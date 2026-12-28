const { Plugin, setIcon } = require("obsidian");

const COLLAPSED_CLASS = "qh-content-collapsed";
const BUTTON_CLASS = "qh-content-toggle";

module.exports = class QhHomeTogglePlugin extends Plugin {
  async onload() {
    this.collapsed = false;
    this.mountTimer = null;
    const saved = await this.loadData();
    if (saved && typeof saved.collapsed === "boolean") this.collapsed = saved.collapsed;

    this.mountAll();
    this.registerEvent(this.app.workspace.on("layout-change", () => this.scheduleMount()));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.scheduleMount()));
    this.app.workspace.onLayoutReady(() => this.mountAll());

    this.observer = new MutationObserver(() => this.scheduleMount());
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.register(() => {
      this.observer.disconnect();
      if (this.mountTimer) window.clearTimeout(this.mountTimer);
    });
  }

  scheduleMount() {
    if (this.mountTimer) window.clearTimeout(this.mountTimer);
    this.mountTimer = window.setTimeout(() => {
      this.mountTimer = null;
      this.mountAll();
    }, 50);
  }

  mountAll() {
    document.querySelectorAll('.workspace-leaf-content[data-type="qiaomu-home"] .qh-root').forEach((root) => {
      this.applyState(root);
      this.ensureButton(root);
    });
  }

  ensureButton(root) {
    const corner = root.querySelector(".qh-corner");
    if (!corner || corner.querySelector(`.${BUTTON_CLASS}`)) return;

    const button = corner.createEl("button", {
      cls: `qh-corner-button ${BUTTON_CLASS}`,
      attr: { type: "button" },
    });
    corner.insertBefore(button, corner.firstChild);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.collapsed = !this.collapsed;
      this.saveData({ collapsed: this.collapsed });
      this.mountAll();
    });
    this.paintButton(button);
  }

  applyState(root) {
    root.classList.toggle(COLLAPSED_CLASS, this.collapsed);
    const button = root.querySelector(`.${BUTTON_CLASS}`);
    if (button) this.paintButton(button);
  }

  paintButton(button) {
    const pressed = String(this.collapsed);
    if (button.getAttribute("aria-pressed") === pressed && button.querySelector("svg")) return;

    const label = this.collapsed ? "显示主页卡片" : "隐藏主页卡片";
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", pressed);
    button.setAttribute("title", label);
    setIcon(button, this.collapsed ? "eye-off" : "eye");
  }
};
