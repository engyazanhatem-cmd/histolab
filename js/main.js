(async function () {
  await HL.store.load();
  await HL.applyTheme(HL.store.setting('theme'));
  HL.route();
})();
