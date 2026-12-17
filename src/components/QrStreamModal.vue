<template>
  <Teleport to="body">
    <div v-if="isOpen" class="stream-modal-overlay" @click="close">
      <div class="stream-modal" @click.stop>
        <button class="close-btn" @click="close" title="Close">
          <X :size="18" />
        </button>

        <div class="stream-modal-head">
          <div class="stream-title-row">
            <div class="stream-title-icon">
              <QrCode :size="20" />
            </div>
            <div class="stream-title-text">
              <h3>QR stream</h3>
              <p>
                No internet and no pairing. One screen plays a looping fountain
                QR stream; the other scans it with its camera.
              </p>
            </div>
          </div>

          <div class="stream-tabs" role="tablist" aria-label="QR stream mode">
            <button
              class="stream-tab"
              :class="{ active: activeTab === 'send' }"
              role="tab"
              :aria-selected="activeTab === 'send'"
              @click="activeTab = 'send'"
            >
              <Send :size="15" />
              Send
            </button>
            <button
              class="stream-tab"
              :class="{ active: activeTab === 'receive' }"
              role="tab"
              :aria-selected="activeTab === 'receive'"
              @click="activeTab = 'receive'"
            >
              <ScanLine :size="15" />
              Receive
            </button>
          </div>
        </div>

        <div class="stream-modal-body">
          <QrStreamSender
            v-if="activeTab === 'send'"
            :article="article"
            :sharedBy="sharedBy"
          />
          <QrStreamReceiver
            v-else
            @save-article="onSaveArticle"
            @notify="onNotify"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'
import { QrCode, ScanLine, Send, X } from 'lucide-vue-next'
import QrStreamSender from './QrStreamSender.vue'
import QrStreamReceiver from './QrStreamReceiver.vue'

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  article: { type: Object, default: null },
  sharedBy: { type: String, default: '' },
  initialTab: { type: String, default: 'send' },
})

const emit = defineEmits(['close', 'save-article', 'notify'])

const activeTab = ref(props.initialTab === 'receive' ? 'receive' : 'send')

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    activeTab.value = props.initialTab === 'receive' ? 'receive' : 'send'
  },
)

const close = () => emit('close')
const onSaveArticle = (article) => emit('save-article', article)
const onNotify = (message, type) => emit('notify', message, type)
</script>

<style scoped>
.stream-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.38);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2700;
  padding: 16px;
  animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.stream-modal {
  position: relative;
  width: 100%;
  max-width: 880px;
  max-height: 94vh;
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  border: 1px solid #e9ecef;
  background: white;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.28);
  animation: slideUp 0.28s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}

@keyframes slideUp {
  from {
    transform: translateY(20px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

.close-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: white;
  border: 1px solid #e9ecef;
  color: #868e96;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  z-index: 10;
}

.close-btn:hover {
  background: #f8f9fa;
  color: #495057;
}

.stream-modal-head {
  padding: 18px 22px 12px;
  border-bottom: 1px solid #eef2f7;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.stream-title-row {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding-right: 28px;
}

.stream-title-icon {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 11px;
  background: #eef2ff;
  color: #4a6cf7;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stream-title-text h3 {
  margin: 0;
  font-size: 18px;
  color: #1f2937;
}

.stream-title-text p {
  margin: 3px 0 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: #6b7280;
}

.stream-tabs {
  display: inline-flex;
  align-self: flex-start;
  gap: 4px;
  padding: 4px;
  border-radius: 11px;
  background: #f1f5f9;
}

.stream-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #64748b;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.stream-tab.active {
  background: white;
  color: #3558e8;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
}

.stream-modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 22px 22px;
  scrollbar-width: thin;
}

.stream-modal-body::-webkit-scrollbar {
  width: 5px;
}

.stream-modal-body::-webkit-scrollbar-thumb {
  background: rgba(108, 117, 125, 0.22);
  border-radius: 20px;
}

@media (max-width: 640px) {
  .stream-modal-overlay {
    padding: 8px;
  }

  .stream-modal {
    max-height: 96vh;
    border-radius: 16px;
  }

  .stream-modal-head {
    padding: 15px 16px 10px;
  }

  .stream-modal-body {
    padding: 15px 16px 18px;
  }
}
</style>
