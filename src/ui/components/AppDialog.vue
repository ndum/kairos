<script setup lang="ts">
import { onMounted, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import IconX from '~icons/tabler/x'

import { useAppearance } from '../composables/use-appearance'

// A modal dialog on top of the native <dialog> element, which traps the focus, closes with
// Escape and makes the rest of the page inert. It opens as a sheet from the bottom on phones,
// and in the middle of larger screens or, for longer content, at their right edge.

const open = defineModel<boolean>('open', { required: true })

const props = withDefaults(defineProps<{ title: string; placement?: 'center' | 'side' }>(), {
  placement: 'center',
})

const { t } = useI18n()
const { still } = useAppearance()
const titleId = useId()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')

/** Longest time the dialog waits for its exit before it closes anyway. */
const EXIT_LIMIT = 300

/**
 * Plays the exit and closes the dialog at its end. A transition of `display` would keep the
 * closed dialog on top of the page, which WebKit does not always end, so the exit is an
 * animation and the dialog closes at the latest after a short limit.
 */
async function leave(element: HTMLDialogElement): Promise<void> {
  if (!still.value && typeof element.animate === 'function') {
    const aside = props.placement === 'side' && matchMedia('(min-width: 900px)').matches
    const exit = element.animate(
      [
        { opacity: 1, translate: '0 0' },
        { opacity: 0, translate: aside ? '2rem 0' : '0 2rem' },
      ],
      { duration: 200, easing: 'ease-in', fill: 'forwards' },
    )
    const limit = new Promise((resolve) => setTimeout(resolve, EXIT_LIMIT))
    await Promise.race([exit.finished.catch(() => undefined), limit])
  }
  // Opened again in the meantime.
  if (open.value) return
  element.close()
  for (const animation of element.getAnimations()) animation.cancel()
}

function sync(isOpen: boolean): void {
  const element = dialog.value
  if (!element) return
  if (isOpen) {
    for (const animation of element.getAnimations()) animation.cancel()
    if (!element.open) element.showModal()
  } else if (element.open) {
    void leave(element)
  }
}

watch(open, sync, { flush: 'post' })
onMounted(() => {
  sync(open.value)
})

/** Clicks on the backdrop reach the dialog element, but outside of its box. */
function closeOnBackdrop(event: MouseEvent): void {
  const element = dialog.value
  if (!element || event.target !== element) return
  const box = element.getBoundingClientRect()
  const inside =
    event.clientX >= box.left &&
    event.clientX <= box.right &&
    event.clientY >= box.top &&
    event.clientY <= box.bottom
  if (!inside) open.value = false
}
</script>

<template>
  <dialog
    ref="dialog"
    class="app-dialog"
    :data-placement="placement"
    :aria-labelledby="titleId"
    @cancel.prevent="open = false"
    @close="open = false"
    @click="closeOnBackdrop"
  >
    <div class="head">
      <!-- The title takes the focus on opening, so the close button shows no ring at first. -->
      <h2
        :id="titleId"
        tabindex="-1"
        autofocus
        class="pt-1 text-2xl font-semibold tracking-tight text-balance outline-none"
      >
        {{ title }}
      </h2>
      <button
        type="button"
        class="close"
        :aria-label="t('dialog.close')"
        :title="t('dialog.close')"
        @click="open = false"
      >
        <IconX aria-hidden="true" />
      </button>
    </div>
    <slot />
  </dialog>
</template>

<style scoped>
.app-dialog {
  position: fixed;
  width: 100%;
  max-width: 34rem;
  max-height: calc(100dvh - 3.25rem);
  margin: auto auto 0;
  overflow-y: auto;
  border: none;
  border-radius: 1.75rem 1.75rem 0 0;
  padding: 1.25rem 1rem calc(env(safe-area-inset-bottom, 0px) + 2rem);
  background: var(--color-sheet);
  box-shadow: var(--shadow-sheet);
  color: var(--color-ink);
  /* A dialog opened from the header on the sky must not take over its text shadow. */
  text-shadow: none;
  overscroll-behavior: contain;
  opacity: 0;
  translate: 0 2rem;
  transition:
    opacity 0.25s,
    translate 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

/*
 * The root of a component also takes the styles of its parent, so a class of the parent with
 * the same name could show the closed dialog. It would then lie unseen over the page and take
 * the scroll gestures on the iPhone. The placement is therefore an attribute, and the closed
 * dialog is hidden on purpose.
 */
.app-dialog:not([open]) {
  display: none;
}

.app-dialog[open] {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  opacity: 1;
  translate: 0 0;
}

/* Only the colour fades. A blur behind the dialog costs much on phones. */
.app-dialog::backdrop {
  background: rgb(8 10 36 / 0.45);
  transition: background-color 0.3s;
}

@starting-style {
  .app-dialog[open] {
    opacity: 0;
    translate: 0 2rem;
  }

  .app-dialog[open]::backdrop {
    background: rgb(8 10 36 / 0);
  }
}

/* The title and the close button stay in view while the content scrolls below them. */
.head {
  position: sticky;
  z-index: 1;
  top: -1.25rem;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin: -1.25rem -1rem 0;
  padding: 1.25rem 1rem 0.5rem;
  background: var(--color-sheet);
}

.close {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  place-items: center;
  border-radius: 9999px;
  background: var(--color-group);
  color: var(--color-ink-muted);
  font-size: 1.25rem;
  transition:
    background-color 0.2s,
    color 0.2s;
}

@media (hover: hover) {
  .close:hover {
    background: var(--color-press);
    color: var(--color-ink);
  }
}

@media (min-width: 640px) {
  .app-dialog {
    margin: auto;
    border-radius: var(--radius-card);
    padding: 1.75rem;
  }

  .head {
    top: -1.75rem;
    margin: -1.75rem -1.75rem 0;
    padding: 1.75rem 1.75rem 0.5rem;
  }
}

/* At the right edge of large screens, the page stays in view next to the dialog. */
@media (min-width: 900px) {
  .app-dialog[data-placement='side'] {
    width: 27.5rem;
    height: 100dvh;
    max-height: 100dvh;
    margin: 0 0 0 auto;
    border-radius: 0;
    padding: 1.5rem 1.375rem 2rem;
    box-shadow: -18px 0 50px rgb(10 11 30 / 0.25);
    translate: 2rem 0;
  }

  .app-dialog[data-placement='side'] .head {
    top: -1.5rem;
    margin: -1.5rem -1.375rem 0;
    padding: 1.5rem 1.375rem 0.5rem;
  }

  .app-dialog[data-placement='side'][open] {
    translate: 0 0;
  }

  @starting-style {
    .app-dialog[data-placement='side'][open] {
      translate: 2rem 0;
    }
  }
}
</style>
