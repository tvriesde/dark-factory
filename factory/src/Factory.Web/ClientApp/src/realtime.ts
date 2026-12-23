import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { useEffect, useRef, useState } from "react";
import type { FactorySession, SessionEvent } from "./types";

type Handlers = {
  onSession?: (s: FactorySession) => void;
  onEvent?: (e: SessionEvent) => void;
  onReconnected?: () => void;
};

/** Subscribes to the factory hub; returns whether the live connection is up. */
export function useFactoryHub(handlers: Handlers): boolean {
  const ref = useRef(handlers);
  ref.current = handlers;
  const [live, setLive] = useState(false);

  useEffect(() => {
    let stopped = false;
    const conn: HubConnection = new HubConnectionBuilder()
      .withUrl("/hubs/factory")
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();
    conn.on("session", (s: FactorySession) => ref.current.onSession?.(s));
    conn.on("event", (e: SessionEvent) => ref.current.onEvent?.(e));
    conn.onreconnecting(() => setLive(false));
    conn.onreconnected(() => {
      setLive(true);
      ref.current.onReconnected?.();
    });
    conn.onclose(() => setLive(false));

    const start = async () => {
      while (!stopped && conn.state === HubConnectionState.Disconnected) {
        try {
          await conn.start();
          setLive(true);
          ref.current.onReconnected?.();
        } catch {
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
    };
    void start();
    return () => {
      stopped = true;
      void conn.stop();
    };
  }, []);

  return live;
}
