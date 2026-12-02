<script setup lang="ts">
import { computed } from 'vue'
import { geti18nMsg } from '@/utils/share'
import SvgIcon from '@/components/base/SvgIcon.vue'

type ThemeMode = 'light' | 'dark' | 'auto'

const props = defineProps({
    modelValue: {
        type: String as () => ThemeMode,
        default: 'auto',
    },
    // effective browser/system preference, used for the auto tooltip only
    systemDark: {
        type: Boolean,
        default: false,
    },
})

const emit = defineEmits(['update:modelValue'])

const modes: { mode: ThemeMode; icon: string }[] = [
    { mode: 'light', icon: 'light-sun' },
    { mode: 'dark', icon: 'dark-moon' },
    { mode: 'auto', icon: 'theme-auto' },
]

const autoTip = computed(() =>
    geti18nMsg(props.systemDark ? 'theme_auto_tip_dark' : 'theme_auto_tip_light')
)

function tipFor(mode: ThemeMode) {
    return mode === 'auto' ? autoTip.value : geti18nMsg(`theme_${mode}`)
}

function setMode(mode: ThemeMode) {
    if (mode !== props.modelValue) {
        emit('update:modelValue', mode)
    }
}

function handleKeydown(event: KeyboardEvent) {
    const idx = modes.findIndex(m => m.mode === props.modelValue)
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault()
        setMode(modes[(idx + modes.length - 1) % modes.length].mode)
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault()
        setMode(modes[(idx + 1) % modes.length].mode)
    }
}
</script>

<template>
    <div class="xx-theme-switch" role="radiogroup" :aria-label="geti18nMsg('theme')"
        @keydown="handleKeydown">
        <button
            v-for="item in modes"
            :key="item.mode"
            type="button"
            class="xx-theme-switch__seg"
            :class="{ 'is-active': modelValue === item.mode }"
            role="radio"
            :aria-checked="modelValue === item.mode"
            :aria-label="geti18nMsg(`theme_${item.mode}`)"
            :title="tipFor(item.mode)"
            :tabindex="modelValue === item.mode ? 0 : -1"
            @click="setMode(item.mode)"
        >
            <SvgIcon :type="item.icon" :size="13" color="currentColor" />
        </button>
    </div>
</template>

<style lang="scss" scoped>
.xx-theme-switch {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 28px;
    padding: 3px;
    border-radius: 14px;
    background-color: var(--xx-fill-color);
    border: 1px solid var(--xx-border-color);
    user-select: none;

    &__seg {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 22px;
        padding: 0;
        border: none;
        border-radius: 11px;
        background-color: transparent;
        color: var(--xx-text-color-regular);
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;

        &:hover:not(.is-active) {
            color: var(--xx-common-text-color);
            background-color: var(--xx-fill-color-deep);
        }

        &.is-active {
            background-color: var(--xx-background-color);
            color: var(--xx-c-primary);
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
        }

        &:focus-visible {
            outline: 2px solid var(--xx-c-primary);
            outline-offset: 1px;
        }

        // the options page reset (`* { color: ... }`) hits every element
        // directly and beats inheritance; take the color back at all levels
        :deep(.qy-tans-icon-box),
        :deep(svg),
        :deep(svg *) {
            color: inherit;
        }
    }
}
</style>