// Resumo legível do navegador para a ficha do lead ("Celular · Android · Chrome").
export function resumoDispositivo(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const tipo = /iPad|Tablet/i.test(ua) ? "Tablet" : /Mobi|Android|iPhone/i.test(ua) ? "Celular" : "Computador";
  const so = /iPhone|iPad|iOS/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "outro sistema";
  const app = /Instagram/i.test(ua)
    ? "Instagram"
    : /FBAN|FBAV|FB_IAB/i.test(ua)
      ? "Facebook"
      : /Edg\//.test(ua)
        ? "Edge"
        : /SamsungBrowser/i.test(ua)
          ? "Samsung Internet"
          : /OPR\//.test(ua)
            ? "Opera"
            : /Firefox|FxiOS/i.test(ua)
              ? "Firefox"
              : /CriOS|Chrome\//.test(ua)
                ? "Chrome"
                : /Safari/i.test(ua)
                  ? "Safari"
                  : "navegador";
  return `${tipo} · ${so} · ${app}`;
}
