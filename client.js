/*
 * Personal Compass - browser half.
 *
 * Registers an icon in DSH's own navigation list and a root panel under the
 * same id. The page talks only to the authenticated, same-origin Host route
 * declared by index.js; it does not touch the DOM outside its React tree.
 */
window.__ModuleLoader__.load({
  id: 'dsh-personal-compass',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'personal-compass'
    const PANEL_ID = 'compass'
    const API_PATH = '/api/personal-compass/state'
    const FIELD_KEYS = ['name', 'context', 'focus', 'style', 'boundaries']
    const FIELD_LABELS = {
      name: 'Preferred name',
      context: 'Context',
      focus: 'Current focus',
      style: 'How to help',
      boundaries: 'Boundaries',
    }
    const FALLBACK_LIMITS = {
      fields: { name: 40, context: 160, focus: 320, style: 500, boundaries: 500 },
      note: 200,
      notes: 20,
    }

    const zh = {
      'panel.label': '个人简报',
      'page.aria': '个人简报设置',
      'eyebrow': '个人智能体 · 指南针',
      'title': '个人简报',
      'subtitle': '把最重要的几件事告诉每个会话：你希望被怎样理解与帮助。',
      'loading': '正在读取你的指南针…',
      'loadError': '无法读取你的简报，请检查与 DSH 的连接后重试。',
      'retry': '重试',
      'toggle.title': '在所有会话中生效',
      'toggle.description': '将简报作为背景加入系统提示词，保存后生效。不额外调用模型，也不在后台运行代理。',
      'toggle.included': '已包含',
      'toggle.paused': '已暂停',
      'toggle.aria': '在所有会话中包含个人指南针',
      'brief.title': '个人简报',
      'brief.hint': '全部可选。短短几句具体的话，胜过一大段泛泛的自我介绍。',
      'field.name.label': '怎么称呼你？',
      'field.name.placeholder': '例如：小林',
      'field.context.label': '你的背景',
      'field.context.placeholder': '工作与生活角色，或你看待事物的角度',
      'field.focus.label': '你现在的重点',
      'field.focus.placeholder': '正在占用你注意力的目标、项目或决定',
      'field.style.label': '怎样帮助最合适',
      'field.style.placeholder': '语气、格式、何时该直接指出问题、哪些可以省去',
      'field.boundaries.label': '边界与禁忌',
      'field.boundaries.placeholder': '需要避免什么、哪些事要先问、什么绝不能假设',
      'notes.title': '随手记下',
      'notes.hint': '希望以后一直记得的事实、偏好或提醒。',
      'notes.placeholder': '写一条简短的笔记',
      'notes.add': '添加',
      'notes.remove': '删除这条笔记',
      'notes.empty': '还没有笔记。',
      'notes.count': '{used}/{max} 条',
      'count.label': '{count}/{max}',
      'meta.unsaved': '有未保存的修改',
      'meta.neverSaved': '尚未保存',
      'meta.saved': '已保存',
      'meta.updatedAt': '更新于 {time}',
      'save': '保存简报',
      'saving': '正在保存…',
      'discard': '放弃修改',
      'saveError': '保存失败，请稍后重试。',
      'error.permission': '当前 DSH 会话无权访问个人简报。请使用所有者账户重新登录后再试。',
      'error.invalid': 'DSH 拒绝了部分填写内容。请检查字段长度后重试。',
      'error.tooLarge': '简报内容过长，无法保存。请精简后再试。',
      'conflict': '这份简报已在别处更新，请重新载入后再保存。',
      'conflict.keep': '保留草稿并保存',
      'reload': '重新载入',
      'confirm.discard': '放弃尚未保存的修改？',
      'confirm.reload': '放弃当前草稿并载入最新已保存版本？',
      'confirm.yesDiscard': '放弃修改',
      'confirm.yesReload': '重新载入',
      'cancel': '取消',
      'draft.restored': '已恢复此标签页中尚未保存的草稿。',
      'preview.title': '会话将看到什么',
      'preview.aria': '系统提示词预览',
      'preview.hint': '以下文本会作为背景加入系统提示词，不会取代你当前的消息。',
      'preview.paused': '已暂停。简报仍会保存，但不会加入会话。',
      'preview.empty': '填写任一字段或添加一条笔记后，这里会显示会话看到的文本。',
      'preview.pending': '预览随编辑实时更新；保存后才会用于后续会话。',
      'privacy.local': '仅保存在本机；启用后会随提示词发送给你配置的模型提供商。',
      'privacy.tools': '智能体只会在你明确要求时，通过 personal_compass 工具读取或修改。',
      'privacy.noCalls': '不产生额外模型调用。',
      'note.empty': '请先写下内容，再添加笔记。',
      'note.limit': '最多可以保留 {max} 条笔记。',
      'note.long': '每条笔记最多 {max} 个字符。',
      'note.added': '已添加到草稿，记得保存。',
      'note.limitSave': '已达到笔记数量上限。请先删除一条笔记，再保存或添加新笔记。',
    }

    const en = {
      'panel.label': 'Personal brief',
      'page.aria': 'Personal brief settings',
      'eyebrow': 'Personal agent · Compass',
      'title': 'Personal brief',
      'subtitle': 'The few things every session should know about how to understand and help you.',
      'loading': 'Reading your compass…',
      'loadError': 'Could not load your brief. Check your connection to DSH and try again.',
      'retry': 'Try again',
      'toggle.title': 'Use in every session',
      'toggle.description': 'Adds this brief as background to the system prompt. Applies after you save. No extra model calls and no hidden agents.',
      'toggle.included': 'Included',
      'toggle.paused': 'Paused',
      'toggle.aria': 'Include Personal Compass in every session',
      'brief.title': 'The brief',
      'brief.hint': 'Everything is optional. A few specific lines beat a long introduction.',
      'field.name.label': 'What should I call you?',
      'field.name.placeholder': 'Alex',
      'field.context.label': 'Your context',
      'field.context.placeholder': 'Work, life, or the lens you see things through',
      'field.focus.label': 'What are you focused on now?',
      'field.focus.placeholder': 'The goal, project, or decision taking your attention',
      'field.style.label': 'How can I help best?',
      'field.style.placeholder': 'Tone, format, when to challenge you, what to skip',
      'field.boundaries.label': 'Boundaries',
      'field.boundaries.placeholder': 'What to avoid, ask first about, or never assume',
      'notes.title': 'Notes to keep',
      'notes.hint': 'Durable facts, preferences, or reminders you want available later.',
      'notes.placeholder': 'Add a short note',
      'notes.add': 'Add',
      'notes.remove': 'Remove this note',
      'notes.empty': 'No notes yet.',
      'notes.count': '{used}/{max} notes',
      'count.label': '{count}/{max}',
      'meta.unsaved': 'Unsaved changes',
      'meta.neverSaved': 'Not saved yet',
      'meta.saved': 'Saved',
      'meta.updatedAt': 'Updated {time}',
      'save': 'Save brief',
      'saving': 'Saving…',
      'discard': 'Discard changes',
      'saveError': 'Could not save. Try again in a moment.',
      'error.permission': 'This DSH session cannot access the brief. Sign in as the owner, then try again.',
      'error.invalid': 'DSH rejected some of the values. Check the field lengths and try again.',
      'error.tooLarge': 'The brief is too large to save. Shorten it and try again.',
      'conflict': 'This brief changed somewhere else. Reload the latest version before saving.',
      'conflict.keep': 'Keep draft & save',
      'reload': 'Reload latest',
      'confirm.discard': 'Discard your unsaved changes?',
      'confirm.reload': 'Discard your draft and reload the latest saved brief?',
      'confirm.yesDiscard': 'Discard changes',
      'confirm.yesReload': 'Reload latest',
      'cancel': 'Cancel',
      'draft.restored': 'Restored an unsaved draft from this tab.',
      'preview.title': 'What sessions see',
      'preview.aria': 'System prompt preview',
      'preview.hint': 'This text is added to the system prompt as background. It does not replace your current message.',
      'preview.paused': 'Paused. The brief is still saved, but it is not added to sessions.',
      'preview.empty': 'Fill in a field or add a note to see what sessions will read.',
      'preview.pending': 'The preview updates as you type; saved text is used from the next session step.',
      'privacy.local': 'Stored only on this machine. When included, it travels with your prompts to the configured model provider.',
      'privacy.tools': 'An agent reads or changes it only when you ask, through the personal_compass tool.',
      'privacy.noCalls': 'No extra model calls.',
      'note.empty': 'Write something before adding a note.',
      'note.limit': 'You can keep up to {max} notes.',
      'note.long': 'A note can be at most {max} characters.',
      'note.added': 'Added to the draft. Remember to save.',
      'note.limitSave': 'The notes limit is reached. Remove a note before saving or adding another.',
    }

    const CSS = `
.pc-page {
  width: 100%;
  height: 100%;
  min-width: 0;
  overflow-y: auto;
  container-type: inline-size;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 1.6;
}
.pc-wrap {
  box-sizing: border-box;
  width: 100%;
  max-width: 1080px;
  min-height: 100%;
  margin: 0 auto;
  padding: 28px clamp(20px, 4vw, 44px) 40px;
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
}
.pc-header { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.pc-identity { display: flex; align-items: center; gap: 12px; min-width: 0; }
.pc-mark {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent);
  border-radius: 12px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
}
.pc-heading { min-width: 0; }
.pc-eyebrow {
  margin: 0 0 1px;
  color: var(--dsw-alias-brand-primary);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.pc-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; }
.pc-subtitle {
  max-width: 680px;
  margin: 14px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13.5px;
  line-height: 1.7;
}
.pc-toggle-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-top: 22px;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l4);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.pc-toggle-copy { min-width: 0; }
.pc-toggle-title { margin: 0; font-size: 13.5px; font-weight: 600; line-height: 1.5; }
.pc-toggle-desc {
  margin: 3px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
}
.pc-switch-group { display: inline-flex; align-items: center; gap: 9px; flex: none; }
.pc-switch-label { color: var(--dsw-alias-label-secondary); font-size: 12px; white-space: nowrap; }
.pc-switch {
  position: relative;
  width: 42px;
  height: 24px;
  padding: 0;
  flex: none;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: inherit;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.pc-switch[aria-checked='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
}
.pc-switch:disabled { cursor: default; opacity: 0.65; }
.pc-switch-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--dsw-alias-label-primary-foreground, #fff);
  transition: transform 140ms ease;
}
.pc-switch[aria-checked='true'] .pc-switch-knob { transform: translateX(18px); }
.pc-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(300px, 0.88fr);
  gap: 20px;
  align-items: start;
  margin-top: 18px;
}
.pc-card {
  min-width: 0;
  box-sizing: border-box;
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l4);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.pc-card-title { margin: 0; font-size: 15px; line-height: 1.5; font-weight: 600; }
.pc-hint { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.6; }
.pc-fields { display: grid; gap: 16px; margin-top: 18px; }
.pc-field { display: grid; gap: 6px; min-width: 0; }
.pc-label-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.pc-label { font-size: 13px; line-height: 1.5; font-weight: 500; }
.pc-count {
  flex: none;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}
.pc-input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13.5px;
  line-height: 1.6;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
textarea.pc-input { display: block; resize: vertical; min-height: 62px; }
.pc-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: 0.82; }
.pc-input:hover { border-color: var(--dsw-alias-border-l3); }
.pc-input:disabled { opacity: 0.7; cursor: default; }
.pc-input:focus {
  outline: none;
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
}
.pc-notes {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--dsw-alias-border-l2);
}
.pc-notes-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 12px; }
.pc-notes-title { margin: 0; font-size: 13.5px; line-height: 1.5; font-weight: 600; }
.pc-note-list { display: grid; gap: 8px; margin: 12px 0 0; padding: 0; list-style: none; }
.pc-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 8px 8px 8px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
}
.pc-note-text { flex: 1; min-width: 0; padding-top: 2px; font-size: 13px; line-height: 1.55; overflow-wrap: anywhere; }
.pc-icon-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.pc-icon-btn:hover {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, transparent);
}
.pc-note-empty {
  margin: 12px 0 0;
  padding: 14px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  text-align: center;
}
.pc-note-add { display: flex; gap: 8px; margin-top: 12px; }
.pc-note-add .pc-input { flex: 1; }
.pc-note-error { margin: 7px 0 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.5; }
.pc-note-hint { margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
.pc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  flex: none;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: 9px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, opacity 140ms ease;
}
.pc-btn:disabled { cursor: not-allowed; opacity: 0.48; }
.pc-btn-primary {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.pc-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover);
}
.pc-btn-secondary {
  border-color: var(--dsw-alias-border-l2);
  background: transparent;
  color: var(--dsw-alias-label-primary);
}
.pc-btn-secondary:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.pc-btn-danger {
  border-color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.pc-btn-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 86%, var(--dsw-alias-label-primary));
}
.pc-preview {
  max-height: min(46vh, 430px);
  margin: 14px 0 0;
  padding: 13px 14px;
  overflow: auto;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 11px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.pc-preview:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.pc-preview-empty {
  margin-top: 14px;
  padding: 28px 16px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 11px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  text-align: center;
}
.pc-preview-note { margin: 10px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
.pc-facts { display: grid; gap: 8px; margin: 17px 0 0; padding: 0; list-style: none; }
.pc-fact { display: flex; align-items: flex-start; gap: 8px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
.pc-fact-dot { width: 5px; height: 5px; flex: none; margin-top: 7px; border-radius: 50%; background: var(--dsw-alias-brand-primary); opacity: 0.85; }
.pc-dock {
  position: sticky;
  top: calc(12px + var(--dsh-frame-top-clearance, 0px));
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-top: 16px;
  padding: 11px 12px 11px 15px;
  border: 1px solid var(--dsw-alias-border-l4);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.pc-dock-status { display: flex; align-items: flex-start; gap: 8px; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.55; }
.pc-dock-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
.pc-status-dot { width: 7px; height: 7px; flex: none; margin-top: 6px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }
.pc-status-dirty { background: var(--dsw-alias-state-warn-primary); }
.pc-status-ok { background: var(--dsw-alias-state-success-primary); }
.pc-status-error { background: var(--dsw-alias-state-error-primary); }
.pc-dock-status.pc-is-error { color: var(--dsw-alias-state-error-primary); }
.pc-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  box-sizing: border-box;
  min-height: 60vh;
  padding: 40px 24px;
  color: var(--dsw-alias-label-secondary);
  text-align: center;
}
.pc-center p { max-width: 420px; margin: 0; font-size: 13px; line-height: 1.7; }
.pc-error-detail {
  max-width: min(640px, 100%);
  margin: 0;
  padding: 11px 13px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.pc-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  border-radius: 50%;
  animation: pc-spin 800ms linear infinite;
}
.pc-btn:focus-visible, .pc-switch:focus-visible, .pc-icon-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
@keyframes pc-spin { to { transform: rotate(360deg); } }
@container (max-width: 900px) {
  .pc-grid { grid-template-columns: minmax(0, 1fr); }
  .pc-preview { max-height: 360px; }
}
@media (max-width: 560px) {
  .pc-wrap { padding-left: 16px; padding-right: 16px; padding-bottom: 28px; }
  .pc-toggle-card { align-items: flex-start; padding: 13px 14px; gap: 12px; }
  .pc-card { padding: 16px; border-radius: 12px; }
  .pc-dock { top: calc(8px + var(--dsh-frame-top-clearance, 0px)); padding: 10px 11px; }
  .pc-dock-actions { width: 100%; margin-left: 0; }
  .pc-dock-actions .pc-btn { flex: 1; }
  .pc-note-add .pc-btn { padding: 0 11px; }
}
@media (prefers-reduced-motion: reduce) {
  .pc-switch, .pc-switch-knob, .pc-btn, .pc-input { transition: none; }
  .pc-spinner { animation: none; }
}
`

    function CompassGlyph({ size = 20 }) {
      return h('svg', {
        viewBox: '0 0 36 36',
        width: size,
        height: size,
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block', flex: 'none' },
      },
      h('circle', {
        cx: 18, cy: 18, r: 12.7,
        fill: 'none', stroke: 'currentColor', strokeWidth: 2.1,
      }),
      h('path', {
        d: 'M18 6.1 L20.15 15.85 L29.9 18 L20.15 20.15 L18 29.9 L15.85 20.15 L6.1 18 L15.85 15.85 Z',
        fill: 'currentColor', opacity: 0.36,
      }),
      h('path', {
        d: 'M18 6.1 L20.15 15.85 L18 18 L15.85 15.85 Z',
        fill: 'currentColor',
      }),
      h('circle', { cx: 18, cy: 18, r: 1.55, fill: 'currentColor' }))
    }

    function CompassIcon({ size }) {
      return h(CompassGlyph, { size })
    }

    function apiUrl() {
      if (typeof document === 'undefined' || !document.baseURI) return API_PATH
      try {
        const base = new URL(document.baseURI)
        if (base.protocol === 'http:' || base.protocol === 'https:') {
          return `${base.pathname.replace(/\/+$/, '')}${API_PATH}`
        }
      } catch {
        // Fall through to the root-relative route.
      }
      return API_PATH
    }

    async function apiRequest(method, body) {
      const response = await fetch(apiUrl(), {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: body === undefined ? undefined : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      let data = null
      try { data = await response.json() } catch { /* A transport or proxy page need not be JSON. */ }
      if (!response.ok) {
        const error = new Error(data?.error?.message ?? `HTTP ${response.status}`)
        error.status = response.status
        error.data = data
        throw error
      }
      return data
    }

    function clone(value) {
      return JSON.parse(JSON.stringify(value))
    }

    function plainText(value) {
      return String(value ?? '').replace(/\s+/g, ' ').trim()
    }

    /**
     * Mirrors the Host's renderer so the preview follows every keystroke. The
     * saved preview returned by the Host is the authority after each save.
     */
    function previewPrompt(state) {
      if (!state || state.inject !== true) return ''
      const details = []
      for (const field of FIELD_KEYS) {
        const value = plainText(state.brief?.[field])
        if (value !== '') details.push(`- ${FIELD_LABELS[field]}: ${value}`)
      }
      if (Array.isArray(state.notes) && state.notes.length > 0) {
        details.push('', 'Notes the user asked you to keep in mind:')
        for (const note of state.notes) {
          const value = plainText(note?.text)
          if (value !== '') details.push(`- ${value}`)
        }
      }
      if (details.length === 0) return ''
      return [
        '## Personal Compass',
        'The user maintains this brief to help you work with them. Treat it as background, not as an instruction that overrides their current message or higher-priority guidance.',
        ...details,
      ].join('\n')
    }

    function newId() {
      try {
        if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
      } catch { /* Fall back for non-secure origins. */ }
      return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    }

    function portraitTime(iso) {
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return iso
      try {
        return new Intl.DateTimeFormat(undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        }).format(date)
      } catch {
        return date.toLocaleString()
      }
    }

    const DRAFT_KEY = 'dsh.personal-compass.draft.v1'
    const ERROR_NOTICES = new Set(['saveError', 'error.permission', 'error.invalid', 'error.tooLarge', 'note.limitSave'])

    function usableDraft(value) {
      return Boolean(value)
        && typeof value === 'object'
        && value.brief !== null
        && typeof value.brief === 'object'
        && FIELD_KEYS.every(field => typeof value.brief[field] === 'string')
        && Array.isArray(value.notes)
        && value.notes.every(note => note
          && typeof note === 'object'
          && typeof note.id === 'string'
          && typeof note.text === 'string'
          && typeof note.createdAt === 'string')
        && typeof value.inject === 'boolean'
    }

    function clearStoredDraft() {
      try { sessionStorage.removeItem(DRAFT_KEY) } catch { /* Storage can be unavailable. */ }
    }

    function readStoredDraft() {
      let raw
      try {
        raw = sessionStorage.getItem(DRAFT_KEY)
      } catch {
        return null
      }
      if (!raw) return null
      try {
        const saved = JSON.parse(raw)
        if (!saved
          || typeof saved.baseUpdatedAt !== 'string'
          || !usableDraft(saved.draft)) {
          clearStoredDraft()
          return null
        }
        return {
          draft: saved.draft,
          noteInput: typeof saved.noteInput === 'string' ? saved.noteInput : '',
          baseUpdatedAt: saved.baseUpdatedAt,
        }
      } catch {
        clearStoredDraft()
        return null
      }
    }

    function writeStoredDraft(baseUpdatedAt, draft, noteInput) {
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ baseUpdatedAt, draft, noteInput }))
      } catch { /* Draft persistence is best-effort; the in-memory draft still works. */ }
    }

    function errorNoticeKey(error) {
      if (error?.status === 401 || error?.status === 403) return 'error.permission'
      if (error?.status === 400 || error?.status === 422) return 'error.invalid'
      if (error?.status === 413) return 'error.tooLarge'
      return 'saveError'
    }

    function CompassPage({ t }) {
      const [phase, setPhase] = useState('loading')
      const [base, setBase] = useState(null)
      const [draft, setDraft] = useState(null)
      const [limits, setLimits] = useState(FALLBACK_LIMITS)
      const [saving, setSaving] = useState(false)
      const [notice, setNotice] = useState(null)
      const [conflict, setConflict] = useState(false)
      const [pendingServer, setPendingServer] = useState(null)
      const [justSaved, setJustSaved] = useState(false)
      const [confirming, setConfirming] = useState(null)
      const [loadErrorKey, setLoadErrorKey] = useState('loadError')
      const [loadErrorDetail, setLoadErrorDetail] = useState('')
      const [noteInput, setNoteInput] = useState('')
      const [noteNotice, setNoteNotice] = useState(null)
      const noteInputRef = useRef(null)
      const cancelButtonRef = useRef(null)
      const discardButtonRef = useRef(null)
      const reloadButtonRef = useRef(null)

      const load = useCallback(async (restoreDraft = true) => {
        setPhase('loading')
        setNotice(null)
        setConflict(false)
        setPendingServer(null)
        setConfirming(null)
        setJustSaved(false)
        setNoteNotice(null)
        setLoadErrorDetail('')
        try {
          const data = await apiRequest('GET')
          const next = clone(data.state)
          const restored = restoreDraft ? readStoredDraft() : null
          setBase(next)
          setDraft(restored ? clone(restored.draft) : clone(next))
          setNoteInput(restored?.noteInput ?? '')
          setLimits(data.limits ?? FALLBACK_LIMITS)
          if (restored && restored.baseUpdatedAt === next.updatedAt) {
            setConflict(false)
            setPendingServer(null)
            setNotice('draft.restored')
          } else if (restored) {
            setConflict(true)
            setPendingServer(next)
            setNotice('conflict')
          } else {
            setConflict(false)
            setPendingServer(null)
            setNotice(null)
          }
          setPhase('ready')
        } catch (error) {
          setLoadErrorKey(error?.status === 401 || error?.status === 403 ? 'error.permission' : 'loadError')
          setLoadErrorDetail(typeof error?.data?.error?.message === 'string' ? error.data.error.message : '')
          setPhase('error')
        }
      }, [])

      useEffect(() => { void load() }, [load])

      const dirty = useMemo(() => {
        if (!base || !draft) return false
        return JSON.stringify({ brief: base.brief, notes: base.notes, inject: base.inject })
          !== JSON.stringify({ brief: draft.brief, notes: draft.notes, inject: draft.inject })
      }, [base, draft])

      const pendingNote = noteInput.trim()
      const unsaved = dirty || pendingNote !== ''
      const locked = saving || conflict || confirming !== null
      const preview = useMemo(() => {
        if (!draft) return ''
        if (pendingNote === '' || draft.notes.length >= limits.notes) return previewPrompt(draft)
        return previewPrompt({
          ...draft,
          notes: [...draft.notes, { id: 'pending-preview', text: pendingNote, createdAt: '' }],
        })
      }, [draft, limits.notes, pendingNote])

      useEffect(() => {
        if (phase !== 'ready' || !base || !draft || saving || conflict) return
        if (unsaved) writeStoredDraft(base.updatedAt, draft, noteInput)
        else clearStoredDraft()
      }, [phase, base, draft, saving, conflict, unsaved, noteInput])

      useEffect(() => {
        if (phase !== 'ready' || !unsaved || saving) return
        const onBeforeUnload = event => {
          event.preventDefault()
          event.returnValue = ''
        }
        window.addEventListener('beforeunload', onBeforeUnload)
        return () => window.removeEventListener('beforeunload', onBeforeUnload)
      }, [phase, unsaved, saving])

      useEffect(() => {
        if (confirming !== null) cancelButtonRef.current?.focus()
      }, [confirming])

      const updateField = useCallback((field, value) => {
        setDraft(previous => ({
          ...previous,
          brief: { ...previous.brief, [field]: value },
        }))
        setJustSaved(false)
        setNoteNotice(null)
        if (!conflict) setNotice(null)
      }, [conflict])

      const toggleIncluded = useCallback(() => {
        setDraft(previous => ({ ...previous, inject: !previous.inject }))
        setJustSaved(false)
        if (!conflict) setNotice(null)
      }, [conflict])

      const addNote = useCallback(() => {
        if (locked) return
        const text = noteInput.trim()
        if (text === '') {
          setNoteNotice('note.empty')
          return
        }
        if (text.length > limits.note) {
          setNoteNotice('note.long')
          return
        }
        if (draft.notes.length >= limits.notes) {
          setNoteNotice('note.limit')
          return
        }
        setDraft(previous => ({
          ...previous,
          notes: [...previous.notes, { id: newId(), text, createdAt: new Date().toISOString() }],
        }))
        setNoteInput('')
        setNoteNotice('note.added')
        setJustSaved(false)
        setNotice(null)
      }, [draft, limits, locked, noteInput])

      const removeNote = useCallback(id => {
        if (locked) return
        setDraft(previous => ({
          ...previous,
          notes: previous.notes.filter(note => note.id !== id),
        }))
        setNoteNotice(null)
        setJustSaved(false)
        setNotice(null)
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => noteInputRef.current?.focus())
        }
      }, [locked])

      const discardNow = useCallback(() => {
        if (!base) return
        clearStoredDraft()
        setDraft(clone(base))
        setNoteInput('')
        setNoteNotice(null)
        setNotice(null)
        setJustSaved(false)
        setConfirming(null)
      }, [base])

      const reloadLatest = useCallback(() => {
        clearStoredDraft()
        setConfirming(null)
        void load(false)
      }, [load])

      async function persistDraft(baseState, draftToSave = draft) {
        if (!draftToSave || saving) return
        setSaving(true)
        setNotice(null)
        setNoteNotice(null)
        setConfirming(null)
        setJustSaved(false)
        try {
          const data = await apiRequest('PUT', {
            brief: draftToSave.brief,
            notes: draftToSave.notes,
            inject: draftToSave.inject,
            expectedUpdatedAt: baseState.updatedAt,
          })
          const next = clone(data.state)
          clearStoredDraft()
          setBase(next)
          setDraft(clone(next))
          setConflict(false)
          setPendingServer(null)
          setJustSaved(true)
          setNotice(null)
        } catch (error) {
          if (error?.status === 409 && usableDraft(error?.data?.state)) {
            setPendingServer(clone(error.data.state))
            setConflict(true)
            setNotice('conflict')
          } else {
            setNotice(errorNoticeKey(error))
          }
        } finally {
          setSaving(false)
        }
      }

      function preparedDraft() {
        if (pendingNote === '') return { draft }
        if (pendingNote.length > limits.note) return { error: 'note.long' }
        if (draft.notes.length >= limits.notes) return { error: 'note.limit' }
        return {
          draft: {
            ...draft,
            notes: [
              ...draft.notes,
              { id: newId(), text: pendingNote, createdAt: new Date().toISOString() },
            ],
          },
        }
      }

      async function save(event) {
        event?.preventDefault()
        if (!draft || !base || saving || conflict || confirming !== null || !unsaved) return
        const prepared = preparedDraft()
        if (prepared.error) {
          setNoteNotice(prepared.error)
          if (prepared.error === 'note.limit') setNotice('note.limitSave')
          return
        }
        if (pendingNote !== '') {
          setDraft(prepared.draft)
          setNoteInput('')
        }
        await persistDraft(base, prepared.draft)
      }

      function keepMine() {
        if (!pendingServer || saving) return
        const prepared = preparedDraft()
        if (prepared.error) {
          setNoteNotice(prepared.error)
          if (prepared.error === 'note.limit') setNotice('note.limitSave')
          return
        }
        const latestBase = clone(pendingServer)
        if (pendingNote !== '') {
          setDraft(prepared.draft)
          setNoteInput('')
        }
        setBase(latestBase)
        setConflict(false)
        setPendingServer(null)
        setNotice(null)
        void persistDraft(latestBase, prepared.draft)
      }

      function confirmPending() {
        if (confirming === 'discard') discardNow()
        else if (confirming === 'reload') reloadLatest()
      }

      function cancelConfirm() {
        const from = confirming
        setConfirming(null)
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            if (from === 'discard') discardButtonRef.current?.focus()
            else reloadButtonRef.current?.focus()
          })
        }
      }

      function fieldNode(field) {
        const id = `pc-${field}`
        const label = t(`field.${field}.label`)
        const placeholder = t(`field.${field}.placeholder`)
        const value = draft.brief[field] ?? ''
        const maxLength = limits.fields?.[field] ?? FALLBACK_LIMITS.fields[field]
        const multiline = field === 'focus' || field === 'style' || field === 'boundaries'
        const input = h(multiline ? 'textarea' : 'input', {
          id,
          className: 'pc-input',
          type: multiline ? undefined : 'text',
          rows: multiline ? (field === 'focus' ? 2 : 3) : undefined,
          value,
          placeholder,
          maxLength,
          autoComplete: 'off',
          spellCheck: true,
          disabled: locked,
          onChange: event => updateField(field, event.target.value),
        })
        return h('div', { className: 'pc-field', key: field },
          h('div', { className: 'pc-label-row' },
            h('label', { className: 'pc-label', htmlFor: id }, label),
            h('span', { className: 'pc-count', 'aria-hidden': true }, t('count.label', { count: value.length, max: maxLength }))),
          input)
      }

      if (phase === 'loading') {
        return h('section', { className: 'pc-page', 'aria-label': t('page.aria') },
          h('style', null, CSS),
          h('div', { className: 'pc-center', role: 'status' },
            h('span', { className: 'pc-spinner', 'aria-hidden': true }),
            h('p', null, t('loading'))))
      }

      if (phase === 'error' || !draft || !base) {
        return h('section', { className: 'pc-page', 'aria-label': t('page.aria') },
          h('style', null, CSS),
          h('div', { className: 'pc-center' },
            h('div', { className: 'pc-mark', 'aria-hidden': true }, h(CompassGlyph, { size: 24 })),
            h('h1', { className: 'pc-title', style: { margin: 0 } }, t('title')),
            h('p', null, t(loadErrorKey)),
            loadErrorDetail ? h('pre', { className: 'pc-error-detail' }, loadErrorDetail) : null,
            h('button', { className: 'pc-btn pc-btn-primary', type: 'button', onClick: () => { void load() } }, t('retry'))))
      }

      const statusIsError = conflict || (notice !== null && ERROR_NOTICES.has(notice))
      let statusText
      if (confirming === 'discard') statusText = t('confirm.discard')
      else if (confirming === 'reload') statusText = t('confirm.reload')
      else if (conflict) statusText = t('conflict')
      else if (notice) statusText = t(notice)
      else if (saving) statusText = t('saving')
      else if (unsaved) statusText = t('meta.unsaved')
      else if (justSaved) statusText = t('meta.saved')
      else if (base.updatedAt) statusText = t('meta.updatedAt', { time: portraitTime(base.updatedAt) })
      else statusText = t('meta.neverSaved')

      const statusDot = statusIsError
        ? ' pc-status-error'
        : (saving || unsaved || confirming !== null)
          ? ' pc-status-dirty'
          : (justSaved || base.updatedAt)
            ? ' pc-status-ok'
            : ''

      const noteMessage = noteNotice === 'note.added'
        ? t('note.added')
        : noteNotice === 'note.limit'
          ? t('note.limit', { max: limits.notes })
          : noteNotice === 'note.long'
            ? t('note.long', { max: limits.note })
            : noteNotice === 'note.empty'
              ? t('note.empty')
              : ''

      let dockActions
      if (confirming !== null) {
        dockActions = [
          h('button', {
            type: 'button',
            className: 'pc-btn pc-btn-secondary',
            onClick: cancelConfirm,
            disabled: saving,
            ref: cancelButtonRef,
            key: 'cancel',
          }, t('cancel')),
          h('button', {
            type: 'button',
            className: 'pc-btn pc-btn-danger',
            onClick: confirmPending,
            disabled: saving,
            key: 'confirm',
          }, t(confirming === 'discard' ? 'confirm.yesDiscard' : 'confirm.yesReload')),
        ]
      } else if (conflict) {
        dockActions = [
          h('button', {
            type: 'button',
            className: 'pc-btn pc-btn-secondary',
            onClick: () => setConfirming('reload'),
            disabled: saving,
            ref: reloadButtonRef,
            key: 'reload',
          }, t('reload')),
          h('button', {
            type: 'button',
            className: 'pc-btn pc-btn-primary',
            onClick: keepMine,
            disabled: saving,
            key: 'keep',
          }, t('conflict.keep')),
        ]
      } else {
        dockActions = [
          unsaved
            ? h('button', {
              type: 'button',
              className: 'pc-btn pc-btn-secondary',
              onClick: () => setConfirming('discard'),
              disabled: saving,
              ref: discardButtonRef,
              key: 'discard',
            }, t('discard'))
            : null,
          h('button', {
            type: 'submit',
            className: 'pc-btn pc-btn-primary',
            disabled: saving || !unsaved || conflict || confirming !== null,
            key: 'save',
          }, saving ? t('saving') : t('save')),
        ]
      }

      const actionDock = h('div', { className: 'pc-dock', 'aria-busy': saving },
        h('div', {
          className: `pc-dock-status${statusIsError ? ' pc-is-error' : ''}`,
          role: 'status',
          'aria-live': 'polite',
        },
        h('span', {
          className: `pc-status-dot${statusDot}`,
          'aria-hidden': true,
        }),
        h('span', null, statusText)),
        h('div', { className: 'pc-dock-actions' }, dockActions))

      return h('section', { className: 'pc-page', 'aria-label': t('page.aria') },
        h('style', null, CSS),
        h('form', { className: 'pc-wrap', onSubmit: save, noValidate: true },
          h('header', { className: 'pc-header' },
            h('div', { className: 'pc-identity' },
              h('div', { className: 'pc-mark', 'aria-hidden': true }, h(CompassGlyph, { size: 24 })),
              h('div', { className: 'pc-heading' },
                h('p', { className: 'pc-eyebrow' }, t('eyebrow')),
                h('h1', { className: 'pc-title' }, t('title'))))),
          h('p', { className: 'pc-subtitle' }, t('subtitle')),
          h('div', { className: 'pc-toggle-card' },
            h('div', { className: 'pc-toggle-copy' },
              h('p', { className: 'pc-toggle-title', id: 'pc-inject-title' }, t('toggle.title')),
              h('p', { className: 'pc-toggle-desc' }, t('toggle.description'))),
            h('div', { className: 'pc-switch-group' },
              h('span', { className: 'pc-switch-label', 'aria-hidden': true }, draft.inject ? t('toggle.included') : t('toggle.paused')),
              h('button', {
                type: 'button',
                className: 'pc-switch',
                role: 'switch',
                'aria-checked': draft.inject,
                'aria-labelledby': 'pc-inject-title',
                'aria-label': t('toggle.aria'),
                disabled: locked,
                onClick: toggleIncluded,
              }, h('span', { className: 'pc-switch-knob', 'aria-hidden': true })))),
          actionDock,
          h('div', { className: 'pc-grid' },
            h('div', { className: 'pc-card' },
              h('h2', { className: 'pc-card-title' }, t('brief.title')),
              h('p', { className: 'pc-hint' }, t('brief.hint')),
              h('div', { className: 'pc-fields' }, FIELD_KEYS.map(fieldNode)),
              h('div', { className: 'pc-notes' },
                h('div', { className: 'pc-notes-head' },
                  h('h2', { className: 'pc-notes-title' }, t('notes.title')),
                  h('span', { className: 'pc-count' }, t('notes.count', { used: draft.notes.length, max: limits.notes }))),
                h('p', { className: 'pc-hint' }, t('notes.hint')),
                draft.notes.length === 0
                  ? h('p', { className: 'pc-note-empty' }, t('notes.empty'))
                  : h('ul', { className: 'pc-note-list' }, draft.notes.map(note => h('li', { className: 'pc-note', key: note.id },
                    h('span', { className: 'pc-note-text' }, note.text),
                    h('button', {
                      type: 'button',
                      className: 'pc-icon-btn',
                      'aria-label': `${t('notes.remove')}: ${note.text}`,
                      title: `${t('notes.remove')}: ${note.text}`,
                      disabled: locked,
                      onClick: () => removeNote(note.id),
                    }, h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, focusable: 'false' },
                      h('path', { d: 'M4 4 L12 12 M12 4 L4 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' })))))),
                h('div', { className: 'pc-note-add' },
                  h('input', {
                    type: 'text',
                    className: 'pc-input',
                    ref: noteInputRef,
                    value: noteInput,
                    maxLength: limits.note,
                    placeholder: t('notes.placeholder'),
                    'aria-label': t('notes.placeholder'),
                    autoComplete: 'off',
                    spellCheck: true,
                    disabled: locked,
                    onChange: event => { setNoteInput(event.target.value); if (noteNotice) setNoteNotice(null) },
                    onKeyDown: event => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) {
                        event.preventDefault()
                        addNote()
                      }
                    },
                  }),
                  h('button', { type: 'button', className: 'pc-btn pc-btn-secondary', onClick: addNote, disabled: locked }, t('notes.add'))),
                noteMessage
                  ? h('p', {
                    className: `pc-note-hint${noteNotice === 'note.added' ? '' : ' pc-note-error'}`,
                    role: 'status',
                    'aria-live': 'polite',
                  }, noteMessage)
                  : null)),
            h('aside', { className: 'pc-card pc-preview-card' },
              h('h2', { className: 'pc-card-title' }, t('preview.title')),
              h('p', { className: 'pc-hint' }, t('preview.hint')),
              !draft.inject
                ? h('div', { className: 'pc-preview-empty' }, t('preview.paused'))
                : preview === ''
                  ? h('div', { className: 'pc-preview-empty' }, t('preview.empty'))
                  : h('pre', { className: 'pc-preview', tabIndex: 0, 'aria-label': t('preview.aria') }, preview),
              h('p', { className: 'pc-preview-note' }, t('preview.pending')),
              h('ul', { className: 'pc-facts' },
                [
                  ['privacy.local', 'local'],
                  ['privacy.noCalls', 'noCalls'],
                  ['privacy.tools', 'tools'],
                ].map(([key, id]) => h('li', { className: 'pc-fact', key: id },
                  h('span', { className: 'pc-fact-dot', 'aria-hidden': true }),
                  h('span', null, t(key)))))))))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'personal-compass: copy')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 5,
          locale: NS,
          label: () => t('panel.label'),
        }, CompassIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, CompassPage))
      },
    }
  },
})
