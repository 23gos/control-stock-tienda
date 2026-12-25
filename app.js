"use strict";

const STORAGE_KEY = "control-stock-tienda.products.v1";
const productDialog = document.querySelector("#product-dialog");
const stockDialog = document.querySelector("#stock-dialog");
const productForm = document.querySelector("#product-form");
const stockForm = document.querySelector("#stock-form");
const rows = document.querySelector("#product-rows");
const emptyState = document.querySelector("#empty-state");
const searchInput = document.querySelector("#search-input");
const toast = document.querySelector("#toast");

let products = loadProducts();
let editingId = null;
let stockChange = null;
let toastTimer;

function loadProducts() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error("Los datos guardados no tienen el formato esperado.");
    return parsed.filter((product) =>
      product && typeof product.id === "string" &&
      typeof product.name === "string" &&
      Number.isFinite(product.stock) && Number.isFinite(product.price) &&
      Number.isFinite(product.threshold)
    );
  } catch (error) {
    console.error("No se pudo cargar el inventario guardado.", error);
    showToast("No se pudo cargar el inventario guardado.");
    return [];
  }
}

function saveProducts(nextProducts = products) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextProducts));
    return true;
  } catch (error) {
    console.error("No se pudo guardar el inventario.", error);
    showToast("No se pudieron guardar los cambios. Revisa el espacio disponible del navegador.");
    return false;
  }
}

function formatNumber(value) {
  return new Intl.NumberFormat("es", { maximumFractionDigits: 2 }).format(value);
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function getStatus(product) {
  if (product.stock === 0) return { text: "Agotado", className: "status-empty" };
  if (product.stock <= product.threshold) return { text: "Stock bajo", className: "status-low" };
  return { text: "En stock", className: "status-ok" };
}

function render() {
  const query = searchInput.value.trim().toLocaleLowerCase("es");
  const visibleProducts = products
    .filter((product) => [product.name, product.category, product.sku].some((value) =>
      String(value || "").toLocaleLowerCase("es").includes(query)
    ))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  rows.innerHTML = visibleProducts.map((product) => {
    const status = getStatus(product);
    const initials = Array.from(product.name.trim()).slice(0, 2).join("").toLocaleUpperCase("es");
    return `<tr>
      <td><div class="product-cell"><span class="product-avatar" aria-hidden="true">${safeText(initials)}</span><span><span class="product-name">${safeText(product.name)}</span><span class="product-sku">${product.sku ? `SKU: ${safeText(product.sku)}` : "Sin código"}</span></span></div></td>
      <td><span class="category-pill">${safeText(product.category || "Sin categoría")}</span></td>
      <td>${formatNumber(product.price)}</td>
      <td><span class="stock-number">${formatNumber(product.stock)}</span><span class="stock-unit">uds.</span></td>
      <td><span class="status ${status.className}">${status.text}</span></td>
      <td><span class="row-actions">
        <button class="action-button" type="button" data-action="in" data-id="${safeText(product.id)}" aria-label="Añadir unidades de ${safeText(product.name)}" title="Añadir stock">＋</button>
        <button class="action-button" type="button" data-action="out" data-id="${safeText(product.id)}" aria-label="Retirar unidades de ${safeText(product.name)}" title="Retirar stock">−</button>
        <button class="action-button" type="button" data-action="edit" data-id="${safeText(product.id)}" aria-label="Editar ${safeText(product.name)}" title="Editar">✎</button>
        <button class="action-button danger" type="button" data-action="delete" data-id="${safeText(product.id)}" aria-label="Eliminar ${safeText(product.name)}" title="Eliminar">×</button>
      </span></td>
    </tr>`;
  }).join("");

  document.querySelector("#product-count").textContent = formatNumber(products.length);
  document.querySelector("#unit-count").textContent = formatNumber(products.reduce((sum, product) => sum + product.stock, 0));
  document.querySelector("#low-stock-count").textContent = formatNumber(products.filter((product) => product.stock <= product.threshold).length);
  document.querySelector("#inventory-value").textContent = formatNumber(products.reduce((sum, product) => sum + product.stock * product.price, 0));

  const noProducts = products.length === 0;
  const noMatches = !noProducts && visibleProducts.length === 0;
  emptyState.classList.toggle("visible", noProducts || noMatches);
  document.querySelector("#empty-title").textContent = noMatches ? "No encontramos productos" : "Todavía no hay productos";
  document.querySelector("#empty-description").textContent = noMatches
    ? "Prueba con otro nombre, categoría o código."
    : "Añade tu primer producto para empezar a controlar el stock.";
  document.querySelector("#empty-add-button").hidden = noMatches;
  document.querySelector("#table-footer").textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? "producto" : "productos"}${query ? " encontrados" : ""}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

function openProductDialog(product = null) {
  editingId = product ? product.id : null;
  productForm.reset();
  productForm.elements.price.value = product ? product.price : "0";
  productForm.elements.stock.value = product ? product.stock : "0";
  productForm.elements.threshold.value = product ? product.threshold : "5";
  productForm.elements.name.value = product ? product.name : "";
  productForm.elements.category.value = product ? product.category : "";
  productForm.elements.sku.value = product ? product.sku : "";
  document.querySelector("#product-dialog-title").textContent = product ? "Editar producto" : "Añadir producto";
  document.querySelector("#save-product-button").textContent = product ? "Guardar cambios" : "Guardar producto";
  document.querySelector("#product-form-error").textContent = "";
  productDialog.showModal();
  productForm.elements.name.focus();
}

function openStockDialog(product, direction) {
  stockChange = { id: product.id, direction };
  stockForm.reset();
  document.querySelector("#stock-dialog-title").textContent = direction === "in" ? "Añadir stock" : "Retirar stock";
  document.querySelector("#stock-current").textContent = `${product.name}: ${formatNumber(product.stock)} unidades disponibles.`;
  document.querySelector("#stock-form-error").textContent = "";
  stockDialog.showModal();
  stockForm.elements.quantity.focus();
  stockForm.elements.quantity.select();
}

document.querySelector("#today").textContent = new Intl.DateTimeFormat("es", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
}).format(new Date());

document.querySelector("#add-product-button").addEventListener("click", () => openProductDialog());
document.querySelector("#empty-add-button").addEventListener("click", () => openProductDialog());
searchInput.addEventListener("input", render);

document.addEventListener("click", (event) => {
  const closeButton = event.target.closest("[data-close-dialog]");
  if (closeButton) {
    closeButton.closest("dialog").close();
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  const product = products.find((item) => item.id === actionButton.dataset.id);
  if (!product) return;

  switch (actionButton.dataset.action) {
    case "in":
    case "out":
      openStockDialog(product, actionButton.dataset.action);
      break;
    case "edit":
      openProductDialog(product);
      break;
    case "delete":
      if (window.confirm(`¿Eliminar "${product.name}" del inventario?`)) {
        const nextProducts = products.filter((item) => item.id !== product.id);
        if (saveProducts(nextProducts)) {
          products = nextProducts;
          render();
          showToast("Producto eliminado.");
        }
      }
      break;
  }
});

productForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(productForm);
  const name = String(form.get("name")).trim();
  const sku = String(form.get("sku")).trim();
  const previous = editingId ? products.find((product) => product.id === editingId) : null;
  const nextProduct = {
    id: editingId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name,
    category: String(form.get("category")).trim(),
    sku,
    price: Number(form.get("price")),
    stock: Number(form.get("stock")),
    threshold: Number(form.get("threshold")),
  };
  const error = document.querySelector("#product-form-error");

  if (!name) {
    error.textContent = "Escribe el nombre del producto.";
    return;
  }
  if (!Number.isFinite(nextProduct.price) || nextProduct.price < 0 ||
      !Number.isInteger(nextProduct.stock) || nextProduct.stock < 0 ||
      !Number.isInteger(nextProduct.threshold) || nextProduct.threshold < 0) {
    error.textContent = "Revisa el precio, la cantidad y el límite de stock.";
    return;
  }
  if (sku && products.some((product) => product.id !== editingId && product.sku.toLocaleLowerCase("es") === sku.toLocaleLowerCase("es"))) {
    error.textContent = "Ya existe un producto con ese código.";
    return;
  }

  const nextProducts = previous
    ? products.map((product) => product.id === editingId ? nextProduct : product)
    : [...products, nextProduct];
  if (saveProducts(nextProducts)) {
    products = nextProducts;
    productDialog.close();
    render();
    showToast(previous ? "Cambios guardados." : "Producto añadido.");
  }
});

stockForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const quantity = Number(new FormData(stockForm).get("quantity"));
  const product = products.find((item) => item.id === stockChange?.id);
  const error = document.querySelector("#stock-form-error");
  if (!Number.isInteger(quantity) || quantity <= 0) {
    error.textContent = "Indica una cantidad entera mayor que cero.";
    return;
  }
  if (!product) {
    error.textContent = "No se encontró el producto seleccionado.";
    return;
  }
  if (stockChange.direction === "out" && quantity > product.stock) {
    error.textContent = "No puedes retirar más unidades de las disponibles.";
    return;
  }

  const nextProducts = products.map((item) => item.id === product.id
    ? { ...item, stock: item.stock + (stockChange.direction === "in" ? quantity : -quantity) }
    : item
  );
  if (saveProducts(nextProducts)) {
    products = nextProducts;
    stockDialog.close();
    render();
    showToast(stockChange.direction === "in" ? "Stock actualizado." : "Salida de stock registrada.");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName) &&
      !productDialog.open && !stockDialog.open) {
    event.preventDefault();
    searchInput.focus();
  }
});

render();
