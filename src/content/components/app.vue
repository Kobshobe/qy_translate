<template>
  <FloatingBall />
  <ContentTrans mode='contentInject' />
</template>

<script lang="ts">
import { defineComponent } from "vue";
import ContentTrans from "@/components/translator/ContentTrans.vue";
import FloatingBall from "./FloatingBall.vue";

export default defineComponent({
  components: {
    ContentTrans,
    FloatingBall,
  },
});
</script>

<style lang="scss">
/* Host pages may use bare element selectors (e.g. example.com ships
   `svg { opacity: .55; margin: -2.75em auto 0 }`) that leak into the injected
   UI and fade icons or offset the loading spinner. Neutralize the common
   vectors inside our root; id specificity outranks page element selectors. */
#phraseJoinewrskdfdswerhnyikyofd {
  svg {
    opacity: 1 !important;
    margin: 0 !important;
    display: inline-block !important;
  }

  p {
    opacity: 1 !important;
  }
}
</style>