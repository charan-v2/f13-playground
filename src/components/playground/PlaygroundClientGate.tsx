"use client";

import * as React from "react";
import { F13Playground } from "./F13Playground";

const emptySubscribe = () => () => {};

export function PlaygroundClientGate() {
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background text-xs text-muted-foreground">
        Loading F13 Playground…
      </div>
    );
  }

  return <F13Playground />;
}
