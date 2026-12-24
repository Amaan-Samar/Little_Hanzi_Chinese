<template>
  <div class="app-container">
    <main class="main-content">
      <RouterView />
    </main>
  </div>
</template>

<script setup>
import { RouterView } from 'vue-router'
// import Header from './components/Header.vue'
</script>
<!-- testing -->
<style>
.app-container {
  width: 100%;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

.main-content {
  flex: 1;
  display: flex;
  justify-content: center;
  width: 100%;
}
</style>
