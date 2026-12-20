<template>
  <section class="profile-panel">
    <template v-if="!showSettings">
      <header class="profile-page-head">
        <div class="page-heading">
          <p class="page-kicker">Account</p>
          <h1>Profile</h1>
        </div>
        <button
          class="settings-entry-btn"
          type="button"
          @click="showSettings = true"
        >
          <Settings :size="16" />
          Settings
        </button>
      </header>

      <article class="profile-card">
        <div class="identity-row">
          <button
            v-if="profile.photo"
            class="avatar-button"
            type="button"
            title="View profile photo"
            @click="isPhotoViewerOpen = true"
          >
            <img
              :src="profile.photo"
              alt="Profile photo"
              class="avatar-image"
            />
          </button>
          <div v-else class="avatar-button avatar-placeholder">
            <span>{{ initials }}</span>
          </div>

          <div class="identity-copy">
            <h2>{{ displayName }}</h2>
            <p v-if="profile.occupation" class="identity-occupation">
              <Briefcase :size="13" />
              <span>{{ profile.occupation }}</span>
            </p>
            <p v-if="locationLine" class="identity-location">
              <MapPin :size="13" />
              <span>{{ locationLine }}</span>
            </p>
          </div>
        </div>

        <dl v-if="detailRows.length" class="detail-list">
          <div v-for="row in detailRows" :key="row.key" class="detail-row">
            <dt>
              <component :is="row.icon" :size="15" />
              <span>{{ row.label }}</span>
            </dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>

        <p v-if="!hasProfileDetails" class="empty-profile-note">
          Add your name, contact details and a short bio from Settings. They
          appear here and travel with articles you share.
        </p>
      </article>

      <article v-if="aboutText" class="about-card">
        <div class="about-head">
          <span class="about-icon">
            <FileText :size="16" />
          </span>
          <div>
            <h3>About</h3>
            <p>Shown with articles you share.</p>
          </div>
        </div>
        <p class="about-text">{{ aboutText }}</p>
      </article>

      <Teleport to="body">
        <div
          v-if="isPhotoViewerOpen"
          class="photo-viewer-overlay"
          @click="isPhotoViewerOpen = false"
        >
          <div class="photo-viewer" @click.stop>
            <button
              class="viewer-close"
              type="button"
              title="Close"
              @click="isPhotoViewerOpen = false"
            >
              <X :size="18" />
            </button>
            <img
              :src="profile.photo"
              alt="Profile photo"
              class="photo-viewer-image"
            />
          </div>
        </div>
      </Teleport>
    </template>

    <ProfileSettings
      v-else
      :profile="profile"
      :settings="settings"
      :backupSupported="backupSupported"
      :backupStatus="backupStatus"
      :backupFileName="backupFileName"
      :backupLastSaved="backupLastSaved"
      :articleCount="articleCount"
      @back="showSettings = false"
      @update-profile="$emit('update-profile', $event)"
      @reset-profile="$emit('reset-profile')"
      @save-settings="$emit('save-settings', $event)"
      @reset-settings="$emit('reset-settings')"
      @choose-backup="$emit('choose-backup')"
      @reconnect-backup="$emit('reconnect-backup')"
      @disable-backup="$emit('disable-backup')"
      @download-backup="$emit('download-backup')"
      @import-backup="$emit('import-backup')"
      @export-share="$emit('export-share')"
      @scan-qr="$emit('scan-qr')"
    />
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import {
  Briefcase,
  FileText,
  Mail,
  MapPin,
  Phone,
  Settings,
  X,
} from 'lucide-vue-next'
import ProfileSettings from './ProfileSettings.vue'

const props = defineProps({
  profile: {
    type: Object,
    required: true,
  },
  settings: {
    type: Object,
    required: true,
  },
  backupSupported: { type: Boolean, default: false },
  backupStatus: { type: String, default: 'off' },
  backupFileName: { type: String, default: '' },
  backupLastSaved: { type: Number, default: null },
  articleCount: { type: Number, default: 0 },
})

defineEmits([
  'update-profile',
  'reset-profile',
  'save-settings',
  'reset-settings',
  'choose-backup',
  'reconnect-backup',
  'disable-backup',
  'download-backup',
  'import-backup',
  'export-share',
  'scan-qr',
])

const showSettings = ref(false)
const isPhotoViewerOpen = ref(false)

const trimmed = (value) => String(value || '').trim()

const displayName = computed(() => trimmed(props.profile.name) || 'Your profile')

const initials = computed(() => {
  const name = trimmed(props.profile.name)
  if (!name) return '你'
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
})

const locationLine = computed(() => {
  const parts = [trimmed(props.profile.city), trimmed(props.profile.country)]
    .filter(Boolean)
  return parts.join(', ')
})

const aboutText = computed(() => trimmed(props.profile.bio))

const detailRows = computed(() => {
  const rows = []
  if (trimmed(props.profile.email)) {
    rows.push({
      key: 'email',
      label: 'Email',
      value: trimmed(props.profile.email),
      icon: Mail,
    })
  }
  if (trimmed(props.profile.phone)) {
    rows.push({
      key: 'phone',
      label: 'Phone',
      value: trimmed(props.profile.phone),
      icon: Phone,
    })
  }
  if (trimmed(props.profile.address)) {
    rows.push({
      key: 'address',
      label: 'Address',
      value: trimmed(props.profile.address),
      icon: MapPin,
    })
  }
  return rows
})

const hasProfileDetails = computed(
  () =>
    Boolean(
      props.profile.photo ||
        trimmed(props.profile.name) ||
        trimmed(props.profile.occupation) ||
        locationLine.value ||
        detailRows.value.length ||
        aboutText.value,
    ),
)
</script>

<style scoped>
.profile-panel {
  width: 100%;
  max-width: 860px;
  margin: 0 auto;
  padding: 22px 16px 130px;
}

.profile-page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.page-kicker {
  margin: 0 0 2px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: #94a3b8;
}

.page-heading h1 {
  margin: 0;
  font-size: 23px;
  line-height: 1.2;
  color: #1f2937;
}

.settings-entry-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 13px;
  border-radius: 10px;
  border: 1px solid #dfe5ee;
  background: white;
  color: #334155;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
  transition: all 0.18s ease;
}

.settings-entry-btn:hover {
  border-color: #c8d3e5;
  color: #4a6cf7;
  transform: translateY(-1px);
}

.profile-card,
.about-card {
  border-radius: 18px;
  border: 1px solid #e9ecef;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.06);
}

.profile-card {
  padding: 20px;
  margin-bottom: 14px;
}

.identity-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.avatar-button {
  width: 76px;
  height: 76px;
  flex-shrink: 0;
  padding: 0;
  border: none;
  border-radius: 22px;
  overflow: hidden;
  background: linear-gradient(135deg, #4a6cf7 0%, #6c5ce7 100%);
  box-shadow: 0 8px 18px rgba(74, 108, 247, 0.24);
}

button.avatar-button {
  cursor: pointer;
  transition: transform 0.18s ease;
}

button.avatar-button:hover {
  transform: translateY(-1px);
}

.avatar-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.identity-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.identity-copy h2 {
  margin: 0;
  font-size: 21px;
  line-height: 1.25;
  color: #1f2937;
  word-break: break-word;
}

.identity-occupation,
.identity-location {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 12.5px;
  line-height: 1.4;
  color: #64748b;
  word-break: break-word;
}

.identity-occupation svg,
.identity-location svg {
  flex-shrink: 0;
}

.identity-location {
  color: #4a6cf7;
  font-weight: 600;
}

.detail-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px 12px;
  margin: 16px 0 0;
  padding-top: 14px;
  border-top: 1px solid #eef2f7;
}

.detail-row {
  min-width: 0;
  padding: 10px 12px;
  border-radius: 11px;
  background: #f8fafc;
  border: 1px solid #eef2f7;
}

.detail-row dt {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #94a3b8;
}

.detail-row dd {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: #334155;
  word-break: break-word;
}

.empty-profile-note {
  margin: 16px 0 0;
  padding-top: 14px;
  border-top: 1px solid #eef2f7;
  font-size: 12.5px;
  line-height: 1.55;
  color: #64748b;
}

.about-card {
  padding: 18px 20px;
}

.about-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.about-icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 10px;
  background: #eef1ff;
  color: #4a6cf7;
  display: flex;
  align-items: center;
  justify-content: center;
}

.about-head h3 {
  margin: 0;
  font-size: 14px;
  color: #1f2937;
}

.about-head p {
  margin: 2px 0 0;
  font-size: 11px;
  color: #94a3b8;
}

.about-text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13.5px;
  line-height: 1.65;
  color: #334155;
}

.photo-viewer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 3000;
  animation: viewerFade 0.18s ease;
}

@keyframes viewerFade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.photo-viewer {
  position: relative;
  width: min(92vw, 460px);
  max-height: 88vh;
  display: flex;
  padding: 14px;
  border-radius: 20px;
  background: white;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
}

.photo-viewer-image {
  width: 100%;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 14px;
  background: #f1f5f9;
  display: block;
}

.viewer-close {
  position: absolute;
  top: -12px;
  right: -12px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid #e9ecef;
  background: white;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
}

.viewer-close:hover {
  background: #f8f9fa;
  color: #334155;
}

@media (max-width: 640px) {
  .profile-panel {
    padding: 16px 12px 128px;
  }

  .profile-page-head {
    align-items: center;
  }

  .profile-card,
  .about-card {
    padding: 16px;
  }

  .identity-row {
    align-items: flex-start;
    gap: 13px;
  }

  .avatar-button {
    width: 64px;
    height: 64px;
    border-radius: 18px;
  }

  .identity-copy h2 {
    font-size: 18px;
  }

  .detail-list {
    grid-template-columns: 1fr;
  }
}
</style>
