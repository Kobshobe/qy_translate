<template>
  <CollSide />
  <div class="main">
    <div class="phrase-list">
      <PhraseItem
        v-for="(item, index) of hook.coll.phraseList"
        :phraseInfo="item"
        :index="index"
        :key="index"
      />
      <LoadStatus />
    </div>
    <CollFooter />
    <ContentTrans mode="option" />
  </div>
</template>

<script setup lang="ts">
import { defineComponent, inject } from "vue";
import PhraseItem from "@/entrypoints/options/components/PhraseItem.vue";
import CollFooter from "@/entrypoints/options/components/CollFooter.vue";
import CollSide from "@/entrypoints/options/components/CollSide.vue";
import LoadStatus from "@/entrypoints/options/components/LoadStatus.vue";
import ContentTrans from '@/components/translator/ContentTrans.vue'
import {type IOptionBaseHook} from '@/interface/options'

const hook = inject('baseHook') as IOptionBaseHook;
hook.coll.initColl()

defineComponent({name: 'CollectionView'})
</script>


<style lang="scss" scoped>
// @import "@/app.scss";

.main {
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  height: 100%;
  width: 100%;
  overflow: hidden;
  .phrase-list {
    box-sizing: border-box;
    height: 100%;
    padding-bottom: 100px;
    overflow: auto;
  }
}
</style>