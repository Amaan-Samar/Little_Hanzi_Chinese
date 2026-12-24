<template>
  <nav class="bottom-nav" aria-label="Main navigation">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      class="nav-tab"
      :class="{ active: modelValue === tab.id }"
      :aria-label="tab.label"
      :title="tab.label"
      @click="$emit('update:modelValue', tab.id)"
    >
      <span class="nav-icon">
        <img
          v-if="tab.id === 'profile' && profilePhoto"
          :src="profilePhoto"
          alt="Profile"
          class="nav-avatar"
        />
        <component v-else :is="tab.icon" :size="21" :stroke-width="1.8" />
      </span>
    </button>
  </nav>
</template>

<script setup>
import { Home, BookOpen, User } from 'lucide-vue-next'

defineProps({
  modelValue: {
    type: String,
    default: 'home',
  },
  profilePhoto: {
    type: String,
    default: '',
  },
})

defineEmits(['update:modelValue'])

const tabs = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'history', label: 'History', icon: BookOpen },
  { id: 'profile', label: 'Profile', icon: User },
]
</script>

<style scoped>
.bottom-nav {
  position: fixed;
  left: 50%;
  bottom: max(12px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 1500;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 22px;
  padding: 0;
  width: auto;
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
  backdrop-filter: none;
}

.nav-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5px;
  border: none;
  border-radius: 0;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: color 0.18s ease, transform 0.18s ease;
}

.nav-tab:hover {
  background: transparent;
  color: #64748b;
}

.nav-tab:active {
  transform: scale(0.92);
}

.nav-tab.active {
  background: transparent;
  border-color: transparent;
  color: #4a6cf7;
}

.nav-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}

.nav-avatar {
  width: 23px;
  height: 23px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  border: 1.5px solid transparent;
}

.nav-tab.active .nav-avatar {
  border-color: #4a6cf7;
}

@media (max-width: 480px) {
  .bottom-nav {
    bottom: max(10px, env(safe-area-inset-bottom));
    gap: 20px;
  }
}
</style>
