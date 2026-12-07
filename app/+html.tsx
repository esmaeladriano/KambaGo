import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-AO">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <title>KambaGo — Partilha de Táxi em Luanda, Angola</title>
        <meta
          name="description"
          content="Aplicação de partilha de táxi em Luanda, Angola. Mais pessoas. Menos custos. Uma só rota."
        />
        <meta property="og:title" content="KambaGo — Partilha de Táxi em Luanda, Angola" />
        <meta
          property="og:description"
          content="Partilha o táxi no teu corredor habitual em Luanda com preço claro por lugar em Kwanzas (AOA)."
        />
        <meta property="og:type" content="website" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body {
                margin: 0;
                padding: 0;
                background-color: #FFFFFF;
                color: #191919;
                font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
              }
              *, *::before, *::after {
                box-sizing: border-box;
              }
              .kambago-mono {
                font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
                font-variant-numeric: tabular-nums;
              }
              .kambago-tabular {
                font-variant-numeric: tabular-nums;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
