;(function () {
  try {
    var stored = localStorage.getItem("theme")
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    var theme = !stored || stored === "system" ? (prefersDark ? "dark" : "light") : stored
    var root = document.documentElement
    root.classList.remove("light", "dark")
    root.classList.add(theme)
    root.style.colorScheme = theme
  } catch (error) {}
})()
