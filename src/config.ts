const host = import.meta.env.VITE_APP_SNAPSERVER_HOST || window.location.host;

const keys = {
  snapserver_host: "snapserver.host",
  theme: "theme",
  showoffline: "showoffline",
  autoplay: "autoplay",
  lang: "lang",
  auth: "auth"
}

enum Theme {
  System = "system",
  Light = "light",
  Dark = "dark",
}

type Lang = 'de' | 'en';

/// Keep the login for this tab only, or for this browser if @p stay is set
function setAuth(auth: string | null, stay: boolean) {
  sessionStorage.removeItem(keys.auth);
  localStorage.removeItem(keys.auth);
  if (auth)
    (stay ? localStorage : sessionStorage).setItem(keys.auth, auth);
}

function setPersistentValue(key: string, value: string) {
  if (window.localStorage) {
    window.localStorage.setItem(key, value);
  }
}

function getPersistentValue(key: string, defaultValue: string = ""): string {
  if (window.localStorage) {
    const value = window.localStorage.getItem(key);
    if (value !== null) {
      return value;
    }
    window.localStorage.setItem(key, defaultValue);
    return defaultValue;
  }
  return defaultValue;
}

const config = {
  get baseUrl() {
    return getPersistentValue(keys.snapserver_host, (window.location.protocol === "https:" ? "wss://" : "ws://") + host);
  },
  set baseUrl(value) {
    setPersistentValue(keys.snapserver_host, value);
  },
  get theme() {
    return getPersistentValue(keys.theme, Theme.System.toString()) as Theme;
  },
  set theme(value: Theme) {
    setPersistentValue(keys.theme, value);
  },
  get showOffline() {
    return getPersistentValue(keys.showoffline, String(false)) === String(true);
  },
  set showOffline(value: boolean) {
    setPersistentValue(keys.showoffline, String(value));
  },
  get autoPlay() {
    return getPersistentValue(keys.autoplay, String(false)) === String(true);
  },
  set autoPlay(value: boolean) {
    setPersistentValue(keys.autoplay, String(value));
  },
  get lang() {
    return getPersistentValue(keys.lang, navigator.language.startsWith('de') ? 'de' : 'en') as Lang;
  },
  set lang(value: Lang) {
    setPersistentValue(keys.lang, value);
  },
  /// base64 encoded 'user:password' or null
  get auth() {
    return sessionStorage.getItem(keys.auth) || localStorage.getItem(keys.auth);
  }
};


export { config, getPersistentValue, setPersistentValue, setAuth, Theme };
export type { Lang };
