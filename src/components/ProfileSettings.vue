<template>
  <div class="profile-settings">
    <header class="settings-page-head">
      <button class="back-btn" type="button" @click="goBack">
        <ArrowLeft :size="16" />
        {{ page === 'hub' ? 'Profile' : 'Settings' }}
      </button>
      <div class="head-copy">
        <p class="page-kicker">Profile</p>
        <h1>{{ pageTitle }}</h1>
        <p v-if="pageSubtitle" class="page-subtitle">{{ pageSubtitle }}</p>
      </div>
    </header>

    <!-- Settings hub ----------------------------------------------------- -->
    <nav v-if="page === 'hub'" class="settings-menu" aria-label="Settings sections">
      <button
        v-for="item in menuItems"
        :key="item.id"
        class="settings-menu-item"
        type="button"
        @click="page = item.id"
      >
        <span class="menu-icon" :class="item.tone">
          <component :is="item.icon" :size="18" />
        </span>
        <span class="menu-copy">
          <strong>{{ item.label }}</strong>
          <span>{{ item.description }}</span>
        </span>
        <ChevronRight :size="17" class="menu-chevron" />
      </button>
    </nav>

    <!-- Personal information --------------------------------------------- -->
    <div v-else-if="page === 'personal'" class="settings-page">
      <div class="panel-card">
        <div class="card-heading">
          <div>
            <h3>Profile photo</h3>
            <p>Resized automatically so backups stay small.</p>
          </div>
        </div>

        <div class="photo-edit-row">
          <div class="photo-preview">
            <img
              v-if="profile.photo"
              :src="profile.photo"
              alt="Profile photo"
              class="photo-preview-image"
            />
            <span v-else>{{ initials }}</span>
          </div>
          <div class="photo-actions">
            <button class="primary-btn" type="button" @click="pickPhoto">
              <Camera :size="14" />
              {{ profile.photo ? 'Change photo' : 'Add photo' }}
            </button>
            <button
              v-if="profile.photo"
              class="ghost-btn danger"
              type="button"
              @click="removePhoto"
            >
              <Trash2 :size="14" />
              Remove
            </button>
          </div>
          <input
            ref="photoInput"
            type="file"
            accept="image/*"
            class="photo-input"
            @change="handlePhotoFile"
          />
        </div>
        <p v-if="photoError" class="photo-error">{{ photoError }}</p>
      </div>

      <div class="panel-card">
        <div class="card-heading">
          <div>
            <h3>Personal information</h3>
            <p>How you appear on articles you share.</p>
          </div>
          <span class="saved-pill">Auto-saved</span>
        </div>

        <div class="field-grid">
          <label class="field">
            <span class="field-label">Name</span>
            <input
              :value="profile.name"
              maxlength="40"
              placeholder="e.g. Amaan"
              class="text-input"
              @input="updateField('name', $event.target.value)"
            />
          </label>

          <label class="field">
            <span class="field-label">Occupation</span>
            <input
              :value="profile.occupation"
              maxlength="80"
              placeholder="e.g. Student, Teacher, Engineer"
              class="text-input"
              @input="updateField('occupation', $event.target.value)"
            />
          </label>

          <label class="field">
            <span class="field-label">Email</span>
            <input
              :value="profile.email"
              type="email"
              maxlength="120"
              placeholder="you@example.com"
              class="text-input"
              @input="updateField('email', $event.target.value)"
            />
          </label>

          <label class="field">
            <span class="field-label">Phone number</span>
            <input
              :value="profile.phone"
              type="tel"
              maxlength="40"
              placeholder="+91 00000 00000"
              class="text-input"
              @input="updateField('phone', $event.target.value)"
            />
          </label>
        </div>

        <div class="form-divider">
          <div>
            <h4>Location <span>Optional</span></h4>
            <p>No map or GPS is used. Leave it empty and it stays hidden on your profile.</p>
          </div>
        </div>

        <div class="field-grid">
          <label class="field">
            <span class="field-label">Country</span>
            <input
              :value="profile.country"
              maxlength="60"
              placeholder="e.g. India"
              class="text-input"
              @input="updateField('country', $event.target.value)"
            />
          </label>

          <label class="field">
            <span class="field-label">City</span>
            <input
              :value="profile.city"
              maxlength="60"
              placeholder="e.g. Mumbai"
              class="text-input"
              @input="updateField('city', $event.target.value)"
            />
          </label>

          <label class="field field-wide">
            <span class="field-label">Address or neighbourhood</span>
            <textarea
              :value="profile.address"
              maxlength="240"
              rows="3"
              placeholder="Street, area, or anything you want to remember"
              class="text-input textarea"
              @input="updateField('address', $event.target.value)"
            ></textarea>
          </label>
        </div>

        <div class="panel-actions">
          <button class="ghost-btn danger" type="button" @click="$emit('reset-profile')">
            Clear profile
          </button>
          <button class="ghost-btn" type="button" @click="$emit('scan-qr')">
            <ScanLine :size="15" />
            Scan QR code
          </button>
        </div>
      </div>
    </div>

    <!-- About ------------------------------------------------------------ -->
    <div v-else-if="page === 'about'" class="settings-page">
      <div class="panel-card">
        <div class="card-heading">
          <div>
            <h3>About you</h3>
            <p>A short introduction shown on your profile and with shared articles.</p>
          </div>
          <span class="saved-pill">Auto-saved</span>
        </div>

        <label class="field">
          <span class="field-label">Bio</span>
          <textarea
            :value="profile.bio"
            maxlength="600"
            rows="7"
            placeholder="e.g. Learning Chinese one paragraph at a time. Ask me about my favourite stories!"
            class="text-input textarea"
            @input="updateField('bio', $event.target.value)"
          ></textarea>
        </label>
        <p class="char-count">{{ (profile.bio || '').length }} / 600</p>
      </div>
    </div>

    <!-- Fonts ------------------------------------------------------------ -->
    <div v-else-if="page === 'fonts'" class="settings-page">
      <SettingsPanel
        section="fonts"
        :settings="settings"
        @save="$emit('save-settings', $event)"
        @reset="$emit('reset-settings')"
      />
    </div>

    <!-- Reading settings ------------------------------------------------- -->
    <div v-else-if="page === 'display'" class="settings-page">
      <SettingsPanel
        section="display"
        :settings="settings"
        @save="$emit('save-settings', $event)"
        @reset="$emit('reset-settings')"
      />
    </div>

    <!-- Database & export ------------------------------------------------ -->
    <div v-else-if="page === 'data'" class="settings-page">
      <div class="panel-card">
        <div class="card-heading">
          <div>
            <h3>Database &amp; export</h3>
            <p>
              Keep a durable copy of your library, profile, and reading
              progress on this device.
            </p>
          </div>
          <span class="db-pill" :class="statusTone">{{ statusLabel }}</span>
        </div>

        <div class="db-status">
          <div class="db-icon" :class="statusTone">
            <ShieldCheck v-if="backupStatus === 'connected'" :size="19" />
            <AlertTriangle
              v-else-if="backupStatus === 'needs-permission' || backupStatus === 'error'"
              :size="19"
            />
            <Database v-else :size="19" />
          </div>
          <div class="db-copy">
            <strong>{{ statusTitle }}</strong>
            <span>{{ statusDetail }}</span>
            <em v-if="backupFileName">{{ backupFileName }}</em>
            <em v-if="backupLastSaved">Last saved {{ formatSaved(backupLastSaved) }}</em>
          </div>
        </div>

        <div class="db-actions">
          <button
            v-if="backupStatus === 'needs-permission'"
            class="primary-btn"
            type="button"
            @click="$emit('reconnect-backup')"
          >
            <RefreshCw :size="14" />
            Reconnect
          </button>
          <button
            v-else-if="backupStatus === 'off' || backupStatus === 'error'"
            class="primary-btn"
            type="button"
            :disabled="!backupSupported"
            @click="$emit('choose-backup')"
          >
            <FolderOpen :size="14" />
            Connect database file
          </button>
          <button
            v-if="backupStatus === 'connected'"
            class="ghost-btn"
            type="button"
            @click="$emit('disable-backup')"
          >
            <Link2Off :size="14" />
            Disconnect
          </button>
          <button class="ghost-btn" type="button" @click="$emit('download-backup')">
            <Download :size="14" />
            Download database
          </button>
          <button class="ghost-btn" type="button" @click="$emit('import-backup')">
            <Upload :size="14" />
            Open shared file
          </button>
          <button class="ghost-btn" type="button" @click="$emit('export-share')">
            <Share2 :size="14" />
            Share library
          </button>
        </div>

        <p v-if="!backupSupported" class="db-note">
          This browser cannot write files automatically. Downloading a database
          file still works everywhere.
        </p>

        <div class="data-stats">
          <div class="data-stat">
            <strong>{{ articleCount }}</strong>
            <span>{{ articleCount === 1 ? 'article' : 'articles' }}</span>
          </div>
          <div class="data-stat">
            <strong>{{ profile.photo ? 'Yes' : 'No' }}</strong>
            <span>profile photo saved</span>
          </div>
        </div>

        <p class="db-note">
          Backups include your profile details and photo, so restoring the file
          on another device brings your identity with it.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  ChevronRight,
  Database,
  Download,
  FileText,
  FolderOpen,
  Link2Off,
  RefreshCw,
  ScanLine,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Type,
  Upload,
  User,
} from 'lucide-vue-next'
import SettingsPanel from './SettingsPanel.vue'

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

const emit = defineEmits([
  'back',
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

const page = ref('hub')
const photoInput = ref(null)
const photoError = ref('')

const MAX_PHOTO_BYTES = 12 * 1024 * 1024
const PHOTO_SIZE = 256
const PHOTO_MAX_CHARS = 400000

const pageTitles = {
  hub: 'Settings',
  personal: 'Personal information',
  about: 'About you',
  fonts: 'Fonts',
  display: 'Reading & layout',
  data: 'Database & export',
}

const pageSubtitles = {
  hub: 'Manage your profile details, reading preferences and backups.',
  personal: 'Edit the details shown on your profile card.',
  about: 'Write a short introduction for your profile.',
  fonts: 'Choose font sizes and the typeface used for Hanzi.',
  display: 'Control visible languages, order and reading modes.',
  data: 'Connect a backup file or move your library safely.',
}

const pageTitle = computed(() => pageTitles[page.value] || 'Settings')
const pageSubtitle = computed(() => pageSubtitles[page.value] || '')

const initials = computed(() => {
  const name = (props.profile.name || '').trim()
  if (!name) return '你'
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
})

const fontLabel = computed(() => {
  const labels = {
    NotoSansSC: 'Noto Sans SC',
    NotoSerifSC: 'Noto Serif SC',
    Inter: 'Inter',
    Roboto: 'Roboto',
    Poppins: 'Poppins',
    ZCOOLKuaiLe: 'ZCOOL KuaiLe',
    MaShanZheng: 'Ma Shan Zheng',
  }
  return labels[props.settings.selectedFont] || 'Noto Sans SC'
})

const statusTone = computed(() => {
  if (props.backupStatus === 'connected') return 'is-good'
  if (
    props.backupStatus === 'needs-permission' ||
    props.backupStatus === 'error'
  ) {
    return 'is-warn'
  }
  return 'is-off'
})

const statusLabel = computed(() => {
  switch (props.backupStatus) {
    case 'connected':
      return 'Connected'
    case 'needs-permission':
      return 'Permission needed'
    case 'error':
      return 'Error'
    case 'unsupported':
      return 'Download only'
    default:
      return 'Not connected'
  }
})

const statusTitle = computed(() => {
  switch (props.backupStatus) {
    case 'connected':
      return 'Database file connected'
    case 'needs-permission':
      return 'Database file needs permission'
    case 'error':
      return 'Could not write the database'
    case 'unsupported':
      return 'Auto-backup is not available here'
    default:
      return 'No database file connected'
  }
})

const statusDetail = computed(() => {
  switch (props.backupStatus) {
    case 'connected':
      return `${props.articleCount} article${props.articleCount === 1 ? '' : 's'} kept in sync automatically.`
    case 'needs-permission':
      return 'Reconnect to let the app write to your existing file.'
    case 'error':
      return 'Check that the file still exists, then choose it again.'
    case 'unsupported':
      return 'Use Download database to keep a copy.'
    default:
      return 'Choose a file once and it stays up to date as you read.'
  }
})

const menuItems = computed(() => [
  {
    id: 'personal',
    label: 'Personal information',
    description: props.profile.name
      ? `${props.profile.name} · contact and location`
      : 'Name, contact details, location and photo',
    icon: User,
    tone: 'blue',
  },
  {
    id: 'about',
    label: 'About you',
    description: props.profile.bio
      ? 'Short bio shown on your profile'
      : 'Add a short bio to your profile',
    icon: FileText,
    tone: 'green',
  },
  {
    id: 'fonts',
    label: 'Fonts',
    description: `${props.settings.fontSize}px · ${fontLabel.value}`,
    icon: Type,
    tone: 'purple',
  },
  {
    id: 'display',
    label: 'Reading & layout',
    description: 'Languages, display order, vertical reading and text options',
    icon: SlidersHorizontal,
    tone: 'amber',
  },
  {
    id: 'data',
    label: 'Database & export',
    description: `${statusLabel.value} · backup and import`,
    icon: Database,
    tone: 'slate',
  },
])

const formatSaved = (timestamp) => {
  const date = new Date(timestamp)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const goBack = () => {
  if (page.value === 'hub') {
    emit('back')
  } else {
    page.value = 'hub'
  }
}

const updateField = (key, value) => {
  emit('update-profile', { ...props.profile, [key]: value })
}

const pickPhoto = () => {
  photoError.value = ''
  photoInput.value?.click()
}

const removePhoto = () => {
  photoError.value = ''
  emit('update-profile', { ...props.profile, photo: '' })
}

// Resize and center-crop the chosen image so a profile photo stays small
// enough for localStorage and backup files.
const processPhoto = (dataUrl) => {
  const image = new Image()
  image.onload = () => {
    const sourceSize = Math.min(image.width, image.height)
    if (!sourceSize) {
      photoError.value = 'That image could not be read.'
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = PHOTO_SIZE
    canvas.height = PHOTO_SIZE
    const context = canvas.getContext('2d')
    if (!context) {
      photoError.value = 'Your browser could not process that image.'
      return
    }

    context.drawImage(
      image,
      (image.width - sourceSize) / 2,
      (image.height - sourceSize) / 2,
      sourceSize,
      sourceSize,
      0,
      0,
      PHOTO_SIZE,
      PHOTO_SIZE,
    )

    let photo = canvas.toDataURL('image/jpeg', 0.84)
    if (photo.length > PHOTO_MAX_CHARS) {
      photo = canvas.toDataURL('image/jpeg', 0.6)
    }
    if (photo.length > PHOTO_MAX_CHARS) {
      photoError.value = 'That photo is still too large. Try a smaller image.'
      return
    }

    emit('update-profile', { ...props.profile, photo })
  }
  image.onerror = () => {
    photoError.value = 'That file is not a supported image.'
  }
  image.src = dataUrl
}

const handlePhotoFile = (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  photoError.value = ''
  if (!file.type.startsWith('image/')) {
    photoError.value = 'Choose an image file (JPEG, PNG, WebP, or GIF).'
    return
  }
  if (file.size > MAX_PHOTO_BYTES) {
    photoError.value = 'Choose an image smaller than 12 MB.'
    return
  }

  const reader = new FileReader()
  reader.onload = () => processPhoto(String(reader.result || ''))
  reader.onerror = () => {
    photoError.value = 'That image could not be read.'
  }
  reader.readAsDataURL(file)
}
</script>

<style scoped>
.profile-settings {
  animation: settingsIn 0.2s ease;
}

@keyframes settingsIn {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.settings-page-head {
  margin-bottom: 14px;
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 12px;
  padding: 6px 10px 6px 7px;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: white;
  color: #475569;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}

.back-btn:hover {
  border-color: #cbd5e1;
  color: #4a6cf7;
  transform: translateX(-1px);
}

.page-kicker {
  margin: 0 0 2px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: #94a3b8;
}

.head-copy h1 {
  margin: 0;
  font-size: 23px;
  line-height: 1.2;
  color: #1f2937;
}

.page-subtitle {
  margin: 5px 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #64748b;
}

.settings-menu {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.settings-menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 13px 14px;
  border: 1px solid #e9ecef;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 5px 16px rgba(15, 23, 42, 0.045);
  color: #1f2937;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: all 0.18s ease;
}

.settings-menu-item:hover {
  border-color: #cbd7f5;
  box-shadow: 0 8px 20px rgba(74, 108, 247, 0.1);
  transform: translateY(-1px);
}

.menu-icon {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu-icon.blue {
  background: #eef1ff;
  color: #4a6cf7;
}

.menu-icon.green {
  background: #ecfdf5;
  color: #059669;
}

.menu-icon.purple {
  background: #f5f3ff;
  color: #7c3aed;
}

.menu-icon.amber {
  background: #fffbeb;
  color: #d97706;
}

.menu-icon.slate {
  background: #f1f5f9;
  color: #475569;
}

.menu-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.menu-copy strong {
  font-size: 13.5px;
  color: #1f2937;
}

.menu-copy span {
  font-size: 11.5px;
  line-height: 1.4;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-chevron {
  flex-shrink: 0;
  color: #94a3b8;
}

.settings-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel-card {
  padding: 18px;
  border-radius: 16px;
  background: white;
  border: 1px solid #e9ecef;
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.05);
}

.card-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.card-heading h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
}

.card-heading p {
  margin: 3px 0 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: #94a3b8;
}

.saved-pill,
.db-pill {
  flex-shrink: 0;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.saved-pill {
  background: #ecfdf5;
  border: 1px solid #bbf7d0;
  color: #04855b;
}

.db-pill.is-good {
  background: #eef1ff;
  border: 1px solid #d8defb;
  color: #4a6cf7;
}

.db-pill.is-warn {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
}

.db-pill.is-off {
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  color: #94a3b8;
}

.photo-edit-row {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.photo-preview {
  width: 62px;
  height: 62px;
  flex-shrink: 0;
  border-radius: 18px;
  overflow: hidden;
  background: linear-gradient(135deg, #4a6cf7 0%, #6c5ce7 100%);
  color: white;
  font-size: 20px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-preview-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.photo-input {
  display: none;
}

.photo-error {
  margin: 10px 0 0;
  padding: 9px 11px;
  border-radius: 9px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 12px;
}

.field-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.field {
  display: block;
}

.field-wide {
  grid-column: 1 / -1;
}

.field-label {
  display: block;
  margin-bottom: 5px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
}

.text-input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #e9ecef;
  border-radius: 9px;
  background: #f8f9fa;
  color: #374151;
  font-size: 14px;
  font-family: inherit;
  outline: none;
  transition: all 0.2s;
}

.text-input:focus {
  border-color: #4a6cf7;
  background: white;
}

.textarea {
  resize: vertical;
  min-height: 74px;
}

.char-count {
  margin: 7px 0 0;
  text-align: right;
  font-size: 10.5px;
  color: #adb5bd;
}

.form-divider {
  margin: 18px 0 12px;
  padding-top: 16px;
  border-top: 1px solid #eef2f7;
}

.form-divider h4 {
  margin: 0;
  font-size: 13px;
  color: #1f2937;
}

.form-divider h4 span {
  margin-left: 5px;
  padding: 2px 6px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.form-divider p {
  margin: 4px 0 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: #94a3b8;
}

.panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.primary-btn,
.ghost-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s;
}

.primary-btn {
  background: #4a6cf7;
  color: white;
  border: 1px solid transparent;
}

.primary-btn:hover:not(:disabled) {
  background: #3a5ce8;
}

.primary-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ghost-btn {
  background: white;
  color: #495057;
  border: 1px solid #e9ecef;
}

.ghost-btn:hover {
  background: #f8f9fa;
  border-color: #cbd5e1;
}

.ghost-btn.danger {
  color: #dc2626;
  border-color: #fecaca;
  background: #fef2f2;
}

.db-status {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px;
  border-radius: 12px;
  background: #f8f9fa;
  border: 1px solid #e9ecef;
}

.db-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.db-icon.is-good {
  background: #eef1ff;
  color: #4a6cf7;
}

.db-icon.is-warn {
  background: #fffbeb;
  color: #b45309;
}

.db-icon.is-off {
  background: #f1f5f9;
  color: #94a3b8;
}

.db-copy {
  flex: 1;
  min-width: 0;
}

.db-copy strong {
  display: block;
  font-size: 13px;
  color: #1f2937;
}

.db-copy span {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.45;
  color: #6b7280;
}

.db-copy em {
  display: block;
  margin-top: 3px;
  font-size: 10.5px;
  font-style: normal;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 12px;
}

.db-note {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.45;
  color: #94a3b8;
}

.data-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 14px;
}

.data-stat {
  padding: 12px;
  border-radius: 11px;
  background: #f8f9fa;
  border: 1px solid #e9ecef;
}

.data-stat strong {
  display: block;
  font-size: 18px;
  color: #1f2937;
}

.data-stat span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: #94a3b8;
}

@media (max-width: 640px) {
  .field-grid {
    grid-template-columns: 1fr;
  }

  .panel-card {
    padding: 16px;
  }

  .data-stats {
    grid-template-columns: 1fr;
  }
}
</style>
