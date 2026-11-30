import JSZip from "jszip";

export async function downloadCleanProjectZip() {
  const zip = new JSZip();

  // Helper to fetch text or fallback
  const fetchText = async (url: string, fallback: string = "") => {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return await res.text();
      }
    } catch (e) {
      console.warn(`Could not fetch ${url}`, e);
    }
    return fallback;
  };

  // 1. README.md
  zip.file(
    "README.md",
    `# Calculadora e Criador de Moldes de Necessaire Box Pro - Standalone Completo

Este arquivo ZIP contém o **CÓDIGO-FONTE COMPLETO E 100% FUNCIONAL** do sistema:
- **100% Livre**: Sem necessidade de login Google ou Firebase.
- **Sem Pagamento / Sem Paywall**: Todos os recursos, ferramentas e exportações liberados para sempre.
- **Ferramentas Inclusas**:
  - Calculadora Matemática Técnica de Necessaires (Altura, Largura, Profundidade, Margens)
  - Visualizador Interativo SVG com ajuste direto no molde (Rotacionar, Redimensionar e Faca de Recorte)
  - Kit Digital & Painel de Estampas (Frente, Faixa Meio, Costas 180° e Texturas)
  - Exportação Completa de Moldes em PDF (Formato 2 Páginas e Formato 4 Páginas A4)
  - Painel Financeiro e Calculadora de Custos de Tecidos / Zíper / Aviamentos
  - Painel de Gestão e Impressão 1:1 com Guia de Teste de Escala

---

## Como Rodar no seu Computador:

### Pré-requisito:
Você só precisa ter o **Node.js** instalado (versão 18 ou superior): https://nodejs.org/

### Passo a Passo:
1. Extraia este arquivo ZIP em uma pasta do seu computador.
2. Abra o terminal (Prompt de Comando ou PowerShell) nessa pasta.
3. Instale as dependências:
   \`\`\`bash
   npm install
   \`\`\`
4. Inicie o sistema:
   \`\`\`bash
   npm run dev
   \`\`\`
5. Abra o link gerado no seu navegador (normalmente: \`http://localhost:3000\` ou \`http://localhost:5173\`).

### Como Gerar a Versão de Produção (Build estático para hospedar):
\`\`\`bash
npm run build
\`\`\`
A pasta \`dist/\` gerada conterá os arquivos prontos para colocar em qualquer hospedagem (Vercel, Netlify, Hostinger, etc.).
`
  );

  // 2. package.json
  zip.file(
    "package.json",
    JSON.stringify(
      {
        name: "calculadora-necessaire-box-pro",
        private: true,
        version: "3.0.0",
        type: "module",
        scripts: {
          dev: "vite --port=3000 --host=0.0.0.0",
          build: "vite build",
          preview: "vite preview",
        },
        dependencies: {
          "@base-ui/react": "^1.4.0",
          "class-variance-authority": "^0.7.1",
          clsx: "^2.1.1",
          jspdf: "^2.5.1",
          jszip: "^3.10.1",
          "lucide-react": "^0.546.0",
          motion: "^12.23.24",
          react: "^19.0.0",
          "react-dom": "^19.0.0",
          recharts: "^3.8.1",
          "tailwind-merge": "^3.5.0",
          "tw-animate-css": "^1.4.0",
        },
        devDependencies: {
          "@tailwindcss/vite": "^4.1.14",
          "@types/node": "^22.14.0",
          "@vitejs/plugin-react": "^5.0.4",
          tailwindcss: "^4.1.14",
          typescript: "~5.8.2",
          vite: "^6.2.0",
        },
      },
      null,
      2
    )
  );

  // 3. vite.config.ts
  zip.file(
    "vite.config.ts",
    `import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
});
`
  );

  // 4. tsconfig.json
  zip.file(
    "tsconfig.json",
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          useDefineForClassFields: false,
          module: "ESNext",
          lib: ["ES2022", "DOM", "DOM.Iterable"],
          skipLibCheck: true,
          moduleResolution: "bundler",
          isolatedModules: true,
          moduleDetection: "force",
          allowJs: true,
          jsx: "react-jsx",
          paths: {
            "@/*": ["./*"],
          },
          allowImportingTsExtensions: true,
          noEmit: true,
        },
      },
      null,
      2
    )
  );

  // 5. index.html
  const indexHtml = await fetchText(
    "/index.html",
    `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Calculadora Necessaire Box Pro</title>
    <link rel="icon" type="image/png" href="/favicon.png" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`
  );
  zip.file("index.html", indexHtml);

  // 6. src/main.tsx
  zip.file(
    "src/main.tsx",
    `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { FirebaseProvider } from './components/FirebaseProvider.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </StrictMode>,
);
`
  );

  // 7. src/index.css
  const indexCss = await fetchText(
    "/src/index.css",
    `@import "tailwindcss";
@import "tw-animate-css";
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&display=swap');

@theme inline {
  --font-heading: 'Playfair Display', serif;
  --font-sans: 'Inter', sans-serif;
  --color-creme: #F3ECE1;
  --color-verde: #A5D6A7;
  --color-marrom: #5D4037;
  --color-laranja: #FF8A65;
  --color-preto: #212121;
}

body {
  background-color: #F3ECE1;
  color: #5D4037;
  font-family: 'Inter', sans-serif;
}
`
  );
  zip.file("src/index.css", indexCss);

  // 8. src/App.tsx (Fetch current updated full App.tsx)
  const appTsx = await fetchText("/src/App.tsx");
  if (appTsx) {
    zip.file("src/App.tsx", appTsx);
  }

  // 9. src/components/LayerControls.tsx
  const layerControlsTsx = await fetchText("/src/components/LayerControls.tsx");
  if (layerControlsTsx) {
    zip.file("src/components/LayerControls.tsx", layerControlsTsx);
  }

  // 10. src/components/FinancialPanel.tsx
  const financialPanelTsx = await fetchText("/src/components/FinancialPanel.tsx");
  if (financialPanelTsx) {
    zip.file("src/components/FinancialPanel.tsx", financialPanelTsx);
  }

  // 11. src/components/AdminPanel.tsx
  const adminPanelTsx = await fetchText("/src/components/AdminPanel.tsx");
  if (adminPanelTsx) {
    zip.file("src/components/AdminPanel.tsx", adminPanelTsx);
  }

  // 12. src/components/FirebaseProvider.tsx (Clean standalone unlocked version)
  zip.file(
    "src/components/FirebaseProvider.tsx",
    `import React, { createContext, useContext } from 'react';

interface AuthContextType {
  user: any;
  userProfile: any;
  loading: boolean;
  isAdmin: boolean;
  isAuthorized: boolean;
  error: string | null;
}

const defaultUser = {
  uid: 'admin_local',
  email: 'dianearts58@gmail.com',
  displayName: 'Diane Arts',
};

const defaultProfile = {
  email: 'dianearts58@gmail.com',
  displayName: 'Diane Arts',
  isAuthorized: true,
  role: 'admin',
  whatsapp: '5586999550248',
};

const AuthContext = createContext<AuthContextType>({
  user: defaultUser,
  userProfile: defaultProfile,
  loading: false,
  isAdmin: true,
  isAuthorized: true,
  error: null,
});

export const useAuth = () => useContext(AuthContext);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <AuthContext.Provider
      value={{
        user: defaultUser,
        userProfile: defaultProfile,
        loading: false,
        isAdmin: true,
        isAuthorized: true,
        error: null,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
`
  );

  // 13. src/lib/firebase.ts (Safe standalone stub)
  zip.file(
    "src/lib/firebase.ts",
    `export const auth: any = {
  currentUser: {
    uid: 'admin_local',
    email: 'dianearts58@gmail.com',
    displayName: 'Diane Arts',
  },
  onAuthStateChanged: (_: any, cb: (user: any) => void) => {
    cb({
      uid: 'admin_local',
      email: 'dianearts58@gmail.com',
      displayName: 'Diane Arts',
    });
    return () => {};
  },
};

export const db: any = {};
export const googleProvider: any = {};
`
  );

  // 14. lib/utils.ts
  const utilsTs = await fetchText(
    "/lib/utils.ts",
    `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`
  );
  zip.file("lib/utils.ts", utilsTs);

  // 15. components/ui/ files
  const buttonTsx = await fetchText("/components/ui/button.tsx");
  if (buttonTsx) zip.file("components/ui/button.tsx", buttonTsx);

  const cardTsx = await fetchText("/components/ui/card.tsx");
  if (cardTsx) zip.file("components/ui/card.tsx", cardTsx);

  const inputTsx = await fetchText("/components/ui/input.tsx");
  if (inputTsx) zip.file("components/ui/input.tsx", inputTsx);

  const labelTsx = await fetchText("/components/ui/label.tsx");
  if (labelTsx) zip.file("components/ui/label.tsx", labelTsx);

  const separatorTsx = await fetchText("/components/ui/separator.tsx");
  if (separatorTsx) zip.file("components/ui/separator.tsx", separatorTsx);

  const sliderTsx = await fetchText("/components/ui/slider.tsx");
  if (sliderTsx) zip.file("components/ui/slider.tsx", sliderTsx);

  // 16. Public Assets (logo, icons, etc.)
  const assetPaths = [
    "/logo.png",
    "/favicon.png",
    "/favicon.ico",
    "/icon-192.png",
    "/icon-512.png",
    "/apple-touch-icon.png",
  ];

  for (const assetPath of assetPaths) {
    try {
      const assetRes = await fetch(assetPath);
      if (assetRes.ok) {
        const blob = await assetRes.blob();
        zip.file(`public${assetPath}`, blob);
      }
    } catch (e) {
      console.warn(`Could not bundle public asset: ${assetPath}`, e);
    }
  }

  // Generate Blob and Trigger Download
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Calculadora_Necessaire_Box_Pro_Completo.zip";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
