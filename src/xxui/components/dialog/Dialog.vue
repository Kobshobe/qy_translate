<script setup lang="ts">
import { defineComponent } from 'vue';
import { UpdateModelValue } from '../../consts/constants';
import { useDialog } from './use-dialog';
import { useQyDarkWithClassNames } from '@/hook/use-qy-dark';

const props = defineProps({
    modelValue: {
        type: Boolean,
        default: false,
    },
    title: {
        type: String,
        default: ''
    },
    width: {
        type: String,
    },
    drawer: {
        type: Boolean,
        default: false,
    }
})

const emit = defineEmits([UpdateModelValue])

const {zIndexStyle, contentStyle, handleSHow} = useDialog(props, emit)
const {classNames} = useQyDarkWithClassNames('xx-dialog__overlay')

defineComponent({name: 'x-dialog'})
</script>

<template>
    <teleport to="body" :disabled="true">
        <transition :name="props.drawer ? 'xx-dialog-drawer' : undefined">
            <div
                v-if="props.modelValue"
                :class="[classNames, { 'xx-dialog__overlay--drawer': props.drawer }]"
                :style="zIndexStyle"
                @click="handleSHow"
            >
                <div
                    class="xx-dialog__content"
                    :style="contentStyle"
                    :role="props.drawer ? 'dialog' : undefined"
                    :aria-label="props.drawer ? props.title : undefined"
                    @click.stop=""
                >
                    <header v-if="props.title" class="xx-dialog__header">
                        {{ props.title }}
                    </header>
                    <div class="xx-dialog__body">
                        <slot></slot>
                    </div>
                    <footer v-if="$slots.footer" class="xx-dialog__footer">
                        <slot name="footer"></slot>
                    </footer>
                </div>
            </div>
        </transition>
    </teleport>
</template>

<style lang="scss" scoped>
.xx-dialog__overlay {
    position: fixed;
    inset: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    background-color: var(--xx-overlay-color-lighter);

    .xx-dialog__content {
        scrollbar-width: thin;
        scrollbar-color: var(--xx-border-color) transparent;

        &::-webkit-scrollbar {
            width: 4px;
        }
        &::-webkit-scrollbar-track {
            background: transparent;
        }
        &::-webkit-scrollbar-thumb {
            background: var(--xx-border-color);
            border-radius: 2px;
        }
        background-color: var(--xx-background-color);
        width: 30%;
        max-height: 80vh;
        padding: 20px;
        border: 1px solid var(--xx-border-only-dark);
        border-radius: 5px;
        overflow-y: auto;
        .xx-dialog__header {
            padding-bottom: 30px;
            color: var(--xx-text-color-regular);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .xx-dialog__footer {
            padding-top: 30px;
        }
    }
}

:global(html:has(.xx-dialog__overlay--drawer)) {
    overflow: hidden;
}

.xx-dialog__overlay--drawer {
    justify-content: flex-end;
    align-items: stretch;

    .xx-dialog__content {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        max-width: 100%;
        max-height: none;
        padding: 0;
        overflow: hidden;
        border: 0;
        border-left: 1px solid var(--xx-border-color);
        border-radius: 0;

        .xx-dialog__header {
            flex: none;
            padding: 20px 24px;
            border-bottom: 1px solid var(--xx-border-color);
            font-size: 18px;
            font-weight: 600;
        }

        .xx-dialog__body {
            flex: 1;
            min-height: 0;
            padding: 20px 24px;
            overflow-y: auto;
            overscroll-behavior: contain;

            &::-webkit-scrollbar {
                width: 5px;
            }

            &:hover::-webkit-scrollbar-thumb {
                background: var(--xx-border-color);
                border-radius: 3px;
            }
        }

        .xx-dialog__footer {
            flex: none;
            padding: 16px 24px;
            border-top: 1px solid var(--xx-border-color);
        }
    }
}

@media (prefers-reduced-motion: no-preference) {
    .xx-dialog-drawer-enter-active,
    .xx-dialog-drawer-leave-active {
        transition: opacity 200ms ease;

        .xx-dialog__content {
            transition: transform 200ms ease;
        }
    }

    .xx-dialog-drawer-enter-from,
    .xx-dialog-drawer-leave-to {
        opacity: 0;

        .xx-dialog__content {
            transform: translateX(100%);
        }
    }
}
</style>
