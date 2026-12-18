(function () {
  "use strict";
  var root = document.documentElement;
  var menu = document.querySelector(".menu-toggle");
  var nav = document.getElementById("garden-nav");
  function closeMenu(returnFocus) {
    if (!menu || !nav) return;
    nav.classList.remove("is-open");
    menu.setAttribute("aria-expanded", "false");
    if (returnFocus) menu.focus();
  }
  if (menu && nav) {
    menu.addEventListener("click", function () {
      var open = menu.getAttribute("aria-expanded") !== "true";
      menu.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    });
    nav.addEventListener("click", function (event) { if (event.target.closest("a")) closeMenu(false); });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") closeMenu(true);
    });
    document.addEventListener("click", function (event) {
      if (!event.target.closest(".header-right")) closeMenu(false);
    });
    window.addEventListener("resize", function () { if (window.innerWidth > 820) closeMenu(false); });
  }

  var dialog = document.getElementById("quick-nav");
  var search = document.getElementById("quick-search");
  var empty = document.getElementById("search-empty");
  if (dialog && typeof dialog.showModal === "function") {
    var previousFocus = null;
    var searchLinks = Array.from(dialog.querySelectorAll("[data-search-link]"));
    function filterLinks() {
      var query = search ? search.value.trim().toLocaleLowerCase() : "";
      var count = 0;
      searchLinks.forEach(function (link) {
        var haystack = (link.textContent + " " + (link.dataset.searchLink || "") + " " + (link.dataset.searchText || "")).toLocaleLowerCase();
        link.hidden = query.length > 0 && !haystack.includes(query);
        if (!link.hidden) count++;
      });
      if (empty) empty.hidden = count !== 0;
    }
    function openNav(trigger) {
      if (dialog.open) return;
      previousFocus = trigger || document.activeElement;
      if (menu && menu.getAttribute("aria-expanded") === "true") {
        if (nav.contains(previousFocus)) previousFocus = menu;
        closeMenu(false);
      }
      if (search) search.value = "";
      filterLinks();
      dialog.showModal();
      root.classList.add("nav-dialog-open");
      if (search) search.focus();
    }
    document.querySelectorAll("[data-open-nav]").forEach(function (button) {
      button.addEventListener("click", function () { openNav(button); });
    });
    dialog.querySelectorAll("[data-close-nav]").forEach(function (button) {
      button.addEventListener("click", function () { dialog.close(); });
    });
    dialog.addEventListener("click", function (event) {
      if (event.target.closest("[data-search-link]")) dialog.close();
      if (event.target === dialog) {
        var rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
    });
    dialog.addEventListener("close", function () {
      root.classList.remove("nav-dialog-open");
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    });
    if (search) search.addEventListener("input", filterLinks);
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dialog.close();
        return;
      }
      var visibleLinks = searchLinks.filter(function (link) { return !link.hidden; });
      if (event.key === "Enter" && document.activeElement === search && visibleLinks.length) {
        event.preventDefault();
        visibleLinks[0].click();
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      if (!visibleLinks.length) return;
      event.preventDefault();
      var index = visibleLinks.indexOf(document.activeElement);
      if (event.key === "ArrowDown") index = (index + 1) % visibleLinks.length;
      else index = index <= 0 ? visibleLinks.length - 1 : index - 1;
      visibleLinks[index].focus();
    }, true);
    document.addEventListener("keydown", function (event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.open) dialog.close();
        else if (!document.querySelector("dialog[open]")) openNav();
      }
    });
  }
})();
