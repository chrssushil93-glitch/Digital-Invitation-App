"use client";
import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/pwa";

/** Turns on the app parts of the site (the offline page) once the page has loaded. */
export default function PwaSetup() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  return null;
}
