import { getLang, t } from "./i18n.js";
import { qty } from "./numfmt.js";

const style = document.createElement("link");
style.rel = "stylesheet";
style.href = new URL("./css/delivery.css", import.meta.url);
document.head.append(style);

// Keep the editor outside the redrawn result so typing never loses focus.
export function mountDelivery(box, entries, change, demo = false) {
  const host = document.createElement("div");
  host.className = "delivery-edit";
  host.dataset.ownFormat = "";
  box.before(host);
  const translations = [];
  for (const { line, index } of entries) {
    const group = document.createElement("fieldset");
    group.innerHTML = `<legend></legend><p></p><div>
      <label><span></span><input inputmode="decimal" autocomplete="off"></label>
      ${demo ? '<button type="button">18 kg</button><button type="button">20 kg</button><button type="button"></button>'
        : '<label><span></span><input autocomplete="off"></label>'}
      </div><small></small>`;
    host.append(group);
    const [amount, unit] = group.querySelectorAll("input");
    const [amountLabel, unitLabel] = group.querySelectorAll("span");
    const hint = group.querySelector("small");
    hint.id = "delivery-hint-" + index;
    amount.setAttribute("aria-describedby", hint.id);
    if (unit) unit.value = line.deliveryUnit || "";
    const buttons = [...group.querySelectorAll("button")];
    function translate() {
      const format = (n, u) => [qty(n, getLang()), u].filter(Boolean).join(" ");
      group.querySelector("legend").textContent = [t("Lieferschein", "Delivery note"),
        !demo && t("Zeile ", "Line ") + (index + 1), line.item].filter(Boolean).join(" · ");
      group.querySelector("p").textContent = [
        line.orderedQty != null && format(line.orderedQty, line.orderUnit) + t(" bestellt", " ordered"),
        line.billedQty != null && format(line.billedQty, line.invoiceUnit) + t(" berechnet", " billed")
      ].filter(Boolean).join(", ");
      amountLabel.textContent = t("Gelieferte Menge", "Delivered quantity") + (demo ? " (kg)" : "");
      if (unit) unitLabel.textContent = t("Einheit", "Unit");
      else buttons[2].textContent = t("Beleg fehlt", "Note missing");
      if (group.disabled) {
        hint.textContent = t("Brief bearbeitet. Für Änderungen oben die Rechnung erneut prüfen.", "Letter edited. To make changes, check the invoice again above.");
        return;
      }
      hint.textContent = amount.getAttribute("aria-invalid") === "true"
        ? t("Geben Sie eine nicht negative Zahl mit bis zu drei Nachkommastellen ein.", "Enter a non-negative number with up to three decimal places.")
        : t("Ohne Beleg leer lassen. Nur bei bestätigter Nichtlieferung 0 eintragen.", "Leave blank without a delivery note. Enter 0 only if you know nothing arrived.");
    }
    function update() {
      const raw = amount.value.trim().replace(",", ".");
      const valid = !raw || (/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(raw) && Number.isSafeInteger(Math.round(Number(raw)*1000)));
      amount.setAttribute("aria-invalid", String(!valid));
      translate();
      const value = valid && raw ? Number(raw) : null;
      change(index, value, unit ? unit.value : value == null ? null : line.invoiceUnit);
      announce();
    }
    amount.addEventListener("input", update);
    unit?.addEventListener("input", update);
    buttons.forEach((button, i) => button.addEventListener("click", () => {
      amount.value = ["18", "20", ""][i];
      update();
    }));
    translations.push(translate);
    translate();
  }
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  host.append(status);
  function announce() {
    status.textContent = [...box.querySelectorAll(".summary .res, .verdict")].map(el => el.textContent).join(" ");
  }
  return {
    translate() { translations.forEach(fn => fn()); announce(); },
    focus() { host.tabIndex = -1; host.focus({ preventScroll: true }); },
    lock() {
      for (const group of host.querySelectorAll("fieldset")) group.disabled = true;
      this.translate();
    },
    destroy() { host.remove(); }
  };
}
