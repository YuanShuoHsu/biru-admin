// https://socket.io/how-to/use-with-nextjs

"use client";

import { useEffect, useState } from "react";
import { type Socket } from "socket.io-client";

import { useAuthStore } from "@/providers/auth-store-provider";

let handshakeToken: string | null | undefined;

export const useSocketConnection = (socket: Socket) => {
  const { session, sessionPromise } = useAuthStore((state) => state);

  const [isConnected, setIsConnected] = useState(false);
  const [transport, setTransport] = useState("N/A");

  // https://socket.io/docs/v4/server-socket-instance/#sockethandshake
  // 後端以連線當下的 cookie 判斷身分，帳號換了要重建底層連線；只斷 namespace 會沿用同一條
  useEffect(() => {
    let ignore = false;

    const reconnectOnAccountChange = async () => {
      const current = session === undefined ? await sessionPromise : session;
      if (ignore) return;

      const token = current?.session.token ?? null;
      const hasChanged =
        handshakeToken !== undefined && handshakeToken !== token;
      handshakeToken = token;
      if (!hasChanged) return;

      const closeEngine = () => socket.io.engine.close();
      // 連線中就關閉的話，Manager 要等連線逾時才會重連
      if (socket.connected) closeEngine();
      else socket.once("connect", () => setTimeout(closeEngine));
    };

    void reconnectOnAccountChange();

    return () => {
      ignore = true;
    };
  }, [session, sessionPromise, socket]);

  useEffect(() => {
    let engine: typeof socket.io.engine | undefined;

    const onUpgrade = (transport: { name: string }) => {
      setTransport(transport.name);
    };

    const detachUpgrade = () => {
      engine?.off("upgrade", onUpgrade);
      engine = undefined;
    };

    const onConnect = () => {
      engine = socket.io.engine;
      setIsConnected(true);
      setTransport(engine.transport.name);
      engine.on("upgrade", onUpgrade);
    };

    const onDisconnect = () => {
      detachUpgrade();
      setIsConnected(false);
      setTransport("N/A");
    };

    if (socket.connected) onConnect();
    else onDisconnect();

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      detachUpgrade();
    };
  }, [socket]);

  // 後台的 room 都要登入；登出後以未登入的身分重連時不算連上，否則會被拒絕加入
  return { isConnected: isConnected && session !== null, transport };
};
