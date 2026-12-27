"use client";

import { useSyncExternalStore } from "react";
import { isLanguage, type Language } from "@/lib/i18n";

const STORAGE_KEY = "padin-language";
const LANGUAGE_EVENT = "padin-language-updated";

let memoryLanguage: Language = "en";
let storageUnavailable = false;

function getSnapshot(): Language {
  if (storageUnavailable) return memoryLanguage;
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : "en";
  } catch {
    return memoryLanguage;
  }
}

function getServerSnapshot(): Language {
  return "en";
}

function subscribe(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY || event.key === null) callback();
  }

  window.addEventListener(LANGUAGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(LANGUAGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function setLanguage(language: Language) {
  memoryLanguage = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
    storageUnavailable = false;
  } catch {
    storageUnavailable = true;
  }
  window.dispatchEvent(new Event(LANGUAGE_EVENT));
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { language, setLanguage };
}
