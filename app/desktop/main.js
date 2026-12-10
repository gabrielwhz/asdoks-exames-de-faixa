const { app, BrowserWindow, shell, Menu, dialog } = require("electron");
const path = require("path");

const SITE = require("./site.json").url;
const ORIGEM = new URL(SITE).origin;
const PERMITIDOS = [ORIGEM, "https://cdn.jsdelivr.net", "https://fonts.googleapis.com", "https://fonts.gstatic.com"];

let janela = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (janela) {
      if (janela.isMinimized()) {
        janela.restore();
      }

      janela.focus();
    }
  });
}

const doSite = url => url.startsWith(SITE) || url.startsWith(ORIGEM + "/");

function criarJanela() {
  janela = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 600,
    title: "Exame de Faixa",
    backgroundColor: "#EEF1F6",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  janela.loadURL(SITE);

  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (doSite(url)) {
      return { action: "allow" };
    }

    shell.openExternal(url);
    return { action: "deny" };
  });

  janela.webContents.on("will-navigate", (e, url) => {
    if (!doSite(url) && !url.startsWith("file:")) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });

  janela.webContents.on("did-fail-load", (e, codigo, desc, url, principal) => {
    if (principal && codigo !== -3) {
      janela.loadFile(path.join(__dirname, "offline.html"), { query: { site: SITE } });
    }
  });

  janela.webContents.session.on("will-download", (e, item) => {
    item.setSaveDialogOptions({
      title: "Salvar PDF",
      defaultPath: path.join(app.getPath("downloads"), item.getFilename())
    });
  });
}

app.on("web-contents-created", (e, contents) => {
  contents.on("will-attach-webview", ev => ev.preventDefault());
});

app.whenReady().then(() => {
  const modelo = [
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
    { role: "editMenu", label: "Editar" },
    {
      label: "Exibir",
      submenu: [
        { label: "Recarregar", accelerator: "CmdOrCtrl+R", click: () => janela && janela.loadURL(SITE) },
        { role: "togglefullscreen", label: "Tela cheia" },
        { type: "separator" },
        { role: "zoomIn", label: "Aumentar" },
        { role: "zoomOut", label: "Diminuir" },
        { role: "resetZoom", label: "Tamanho normal" }
      ]
    },
    {
      label: "Ajuda",
      submenu: [{
        label: "Sobre o Exame de Faixa",
        click: () => dialog.showMessageBox(janela, {
          type: "info",
          title: "Exame de Faixa",
          message: "Exame de Faixa",
          detail: `Versão do app ${app.getVersion()}\nSite: ${SITE}`
        })
      }]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(modelo));
  criarJanela();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      criarJanela();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
