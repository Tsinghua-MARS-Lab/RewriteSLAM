'use strict';
const $ = (q) => document.querySelector(q);
const $$ = (q) => [...document.querySelectorAll(q)];
function select(selector, btn) {
  $$(selector).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
}
$('#copy').onclick = async function () {
  let copied = false;
  try {
    await navigator.clipboard.writeText($('code').textContent);
    copied = true;
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren($('code'));
    copied = document.execCommand('copy');
    if (copied) selection.removeAllRanges();
  }
  this.textContent = copied ? 'Copied' : 'Select and copy';
  setTimeout(() => (this.textContent = 'Copy citation'), 2300);
};

const menu = $('#menu');
function showNav(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#nav').classList.toggle('open', open);
}
menu.onclick = () => showNav(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) showNav(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showNav(false);
    menu.focus();
  }
});
document.querySelector('header').addEventListener('focusout', (e) => {
  if (!e.currentTarget.contains(e.relatedTarget)) showNav(false);
});
