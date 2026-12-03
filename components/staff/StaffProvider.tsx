"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type StaffContextValue = {
  query: string;
  setQuery: (query: string) => void;
  message: string;
  announce: (message: string) => void;
};
const StaffContext = createContext<StaffContextValue | null>(null);

export function StaffProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [message, announce] = useState("");
  return <StaffContext value={{ query, setQuery, message, announce }}>{children}</StaffContext>;
}

export function useStaff() {
  const context = useContext(StaffContext);
  if (!context) throw new Error("Staff components require StaffProvider.");
  return context;
}
