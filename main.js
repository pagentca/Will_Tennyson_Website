const buttons = document.querySelectorAll(".code");

buttons.forEach((button) => {
  const label = button.querySelector(".copy-label");
  let resetTimer = 0;

  button.addEventListener("click", async () => {
    const code = button.dataset.code;
    if (!code || !label) return;

    try {
      await navigator.clipboard.writeText(code);
    } catch {
      label.textContent = "Copy failed";
      return;
    }

    label.textContent = "Copied";
    button.classList.add("is-copied");
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      label.textContent = "Copy";
      button.classList.remove("is-copied");
    }, 1600);
  });
});
