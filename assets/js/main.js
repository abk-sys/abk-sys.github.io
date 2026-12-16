// Theme toggle, mobile menu and copyright year, shared by every page.
(function () {
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  var themeBtn = document.querySelector(".theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var root = document.documentElement;
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    });
  }

  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
    });
  }

  // Cite dialog on publication pages: open, close, copy, download.
  var dialog = document.querySelector(".cite-dialog");
  if (dialog) {
    var bib = dialog.querySelector(".cite-text").textContent;
    document.querySelectorAll(".js-cite").forEach(function (b) {
      b.addEventListener("click", function () { dialog.showModal(); });
    });
    dialog.querySelector(".cite-close").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    var copyBtn = dialog.querySelector(".js-copy");
    copyBtn.addEventListener("click", function () {
      navigator.clipboard.writeText(bib).then(function () {
        copyBtn.textContent = "Copied";
        setTimeout(function () { copyBtn.textContent = "Copy"; }, 1500);
      });
    });
    var dl = dialog.querySelector(".js-download");
    dl.addEventListener("click", function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bib], { type: "application/x-bibtex" }));
      a.download = dl.getAttribute("data-filename");
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    });
  }

  // Email is assembled here so the address is not sitting in the HTML for scrapers.
  document.querySelectorAll("[data-mail]").forEach(function (a) {
    var addr = a.getAttribute("data-mail").split("").reverse().join("");
    a.href = "mailto:" + addr;
    if (a.hasAttribute("data-mail-text")) a.textContent = addr;
  });
})();
