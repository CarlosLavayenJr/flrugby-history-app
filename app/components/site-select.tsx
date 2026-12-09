"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

type Option = { value: string; label: string; description?: string };
type Props = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  name?: string;
  className?: string;
  searchLabel?: string;
};

function menuPosition(button: HTMLButtonElement) {
  const bounds = button.getBoundingClientRect();
  const viewport = window.visualViewport;
  const masthead = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--masthead-height")) || 0;
  const viewportTop = viewport?.offsetTop ?? 0;
  const above = bounds.top - Math.max(masthead, viewportTop) - 14;
  const below = viewportTop + (viewport?.height ?? window.innerHeight) - bounds.bottom - 14;
  const opensAbove = below < 245 && above > below;
  return { above: opensAbove, height: Math.max(0, Math.min(320, Math.floor(opensAbove ? above : below))) };
}

function searchableText(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[–—]/g, "-");
}

export function SiteSelect({ label, value, options, onChange, name, className, searchLabel }: Props) {
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const listId = `${id}-list`;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const [position, setPosition] = useState({ above: false, height: 320 });
  const selected = options.find((option) => option.value === value);
  const words = searchableText(search).trim().split(/\s+/).filter(Boolean);
  const visible = words.length
    ? options.filter(({ label, description }) => {
      const text = searchableText(`${label} ${description ?? ""}`);
      return words.every((word) => text.includes(word));
    })
    : options;
  const activeIndex = Math.min(highlighted, visible.length - 1);
  const activeId = activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined;

  useEffect(() => {
    if (!open) return;
    (input.current ?? list.current)?.focus({ preventScroll: true });

    function onOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }

    function positionMenu() {
      if (!trigger.current) return;
      const next = menuPosition(trigger.current);
      setPosition((current) => current.height === next.height && current.above === next.above ? current : next);
    }

    const viewport = window.visualViewport;
    document.addEventListener("pointerdown", onOutsidePress);
    window.addEventListener("scroll", positionMenu, { passive: true });
    window.addEventListener("resize", positionMenu);
    viewport?.addEventListener("resize", positionMenu);
    return () => {
      document.removeEventListener("pointerdown", onOutsidePress);
      window.removeEventListener("scroll", positionMenu);
      window.removeEventListener("resize", positionMenu);
      viewport?.removeEventListener("resize", positionMenu);
    };
  }, [open]);

  useEffect(() => {
    const box = list.current;
    const option = activeId && document.getElementById(activeId);
    if (!open || !box || !option) return;
    const end = option.offsetTop + option.offsetHeight;
    if (option.offsetTop < box.scrollTop) box.scrollTop = option.offsetTop;
    else if (end > box.scrollTop + box.clientHeight) box.scrollTop = end - box.clientHeight;
  }, [activeId, open, search]);

  function openMenu(index = Math.max(0, options.findIndex((option) => option.value === value))) {
    if (!trigger.current) return;
    setSearch("");
    setHighlighted(index);
    setPosition(menuPosition(trigger.current));
    setOpen(true);
  }

  function closeMenu() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function choose(option: Option) {
    closeMenu();
    if (value !== option.value) onChange(option.value);
  }

  function navigate(event: KeyboardEvent) {
    const editing = event.target === input.current;
    const typing = !editing && event.key.length === 1 && event.key !== " " && !event.metaKey && !event.ctrlKey && !event.altKey;
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(event.key === "ArrowUp" ? Math.max(0, options.length - 1) : undefined);
      } else if (typing) {
        const index = options.findIndex((option) => searchableText(option.label).startsWith(searchableText(event.key)));
        if (index >= 0) {
          event.preventDefault();
          openMenu(index);
        }
      }
      return;
    }

    const last = visible.length - 1;
    if (event.key === "Escape") {
      event.stopPropagation();
      closeMenu();
    } else if (event.key === "ArrowDown") setHighlighted(Math.max(0, Math.min(last, activeIndex + 1)));
    else if (event.key === "ArrowUp") setHighlighted(Math.max(0, activeIndex - 1));
    else if (event.key === "Home" && !editing) setHighlighted(0);
    else if (event.key === "End" && !editing) setHighlighted(Math.max(0, last));
    else if (event.key === "Enter" || (event.key === " " && !editing)) {
      if (visible[activeIndex]) choose(visible[activeIndex]);
    } else if (typing) {
      const index = visible.findIndex((option, index) => index > activeIndex && searchableText(option.label).startsWith(searchableText(event.key)));
      const wrapped = index < 0 ? visible.findIndex((option) => searchableText(option.label).startsWith(searchableText(event.key))) : index;
      if (wrapped < 0) return;
      setHighlighted(wrapped);
    } else return;
    event.preventDefault();
  }

  return (
    <div className={className ? `site-select-field ${className}` : "site-select-field"}>
      <span id={labelId}>{label}</span>
      <div
        className="site-select"
        ref={root}
        onKeyDown={navigate}
        onBlur={(event) => {
          if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
      >
        {name && <input type="hidden" name={name} value={value} />}
        <button
          className="site-select-trigger"
          type="button"
          ref={trigger}
          aria-labelledby={labelId}
          aria-describedby={valueId}
          aria-expanded={open}
          aria-haspopup={searchLabel ? "dialog" : "listbox"}
          aria-controls={open ? (searchLabel ? `${id}-menu` : listId) : undefined}
          onClick={() => open ? setOpen(false) : openMenu()}
        >
          <span id={valueId}>{selected?.label ?? label}{selected?.description && ` · ${selected.description}`}</span>
          <span className="chevron" aria-hidden="true" />
        </button>
        {open && (
          <div
            id={`${id}-menu`}
            className="site-select-menu"
            data-above={position.above}
            style={{ maxHeight: position.height }}
            role={searchLabel ? "dialog" : undefined}
            aria-labelledby={searchLabel ? labelId : undefined}
          >
            {searchLabel && (
              <input
                className="site-select-search"
                type="search"
                role="combobox"
                ref={input}
                aria-label={searchLabel}
                aria-autocomplete="list"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={activeId}
                autoComplete="off"
                placeholder={searchLabel}
                value={search}
                onChange={(event) => {
                  setHighlighted(0);
                  setSearch(event.target.value);
                }}
              />
            )}
            <ul
              className="site-select-options"
              id={listId}
              role="listbox"
              ref={list}
              aria-labelledby={labelId}
              tabIndex={searchLabel ? undefined : -1}
              aria-activedescendant={searchLabel ? undefined : activeId}
            >
              {visible.map((option, index) => (
                <li
                  key={option.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={option.value === value}
                  data-highlighted={index === activeIndex}
                  onPointerMove={(event) => {
                    if (event.pointerType === "mouse") setHighlighted(index);
                  }}
                  onClick={() => choose(option)}
                >
                  <span>{option.label}{option.description && <small>{option.description}</small>}</span>
                  {option.value === value && <span aria-hidden="true" className="site-select-check">✓</span>}
                </li>
              ))}
            </ul>
            {!visible.length && <p className="site-select-empty" role="status">No matches found.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
