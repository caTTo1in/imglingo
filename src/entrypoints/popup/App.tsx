import { useEffect, useMemo, useState } from 'react';
import {
  AUTO_OCR_LANG_CODE,
  DEFAULT_SETTINGS,
  getOcrLangShortLabel,
  OCR_LANGUAGES,
  PROVIDER_PRESETS,
  TARGET_LANGUAGES,
  type OcrEngineType,
  type TranslationPipelineMode,
  type TranslationSettings,
} from '../../core/types';
import { getUiStrings, PRESET_EN_LABELS, resolveUiLocale } from '../../utils/i18n';
import { requestCheckLocalOcrHealth } from '../../utils/messaging';
import { loadSettings, saveSettings } from '../../utils/storage';
import { SearchablePopover, type DropdownOption } from './Dropdown';

type ActivePopover = 'source' | 'target' | 'preset' | null;

function isPresetTargetLang(code: string): boolean {
  return TARGET_LANGUAGES.some((item) => item.code === code);
}

function isPresetOcrLang(code: string): boolean {
  return code === AUTO_OCR_LANG_CODE || OCR_LANGUAGES.some((item) => item.code === code);
}

function getTargetLangShortLabel(code: string): string {
  const match = TARGET_LANGUAGES.find((item) => item.code === code);
  if (!match) return code || '简体中文';
  return match.label.split(' (')[0];
}

export default function App() {
  const [settings, setSettings] = useState<TranslationSettings>(DEFAULT_SETTINGS);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('mock');
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);
  const [showKey, setShowKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [healthState, setHealthState] = useState<{
    checking: boolean;
    ok?: boolean;
    message?: string;
  }>({ checking: false });

  useEffect(() => {
    void loadSettings().then((loaded) => {
      setSettings(loaded);
      const matched = PROVIDER_PRESETS.find(
        (p) =>
          p.provider === loaded.provider &&
          (p.provider === 'mock' || p.baseUrl === loaded.baseUrl),
      );
      if (matched) {
        setSelectedPresetId(matched.id);
      } else if (loaded.provider === 'openai') {
        setSelectedPresetId('openai');
      } else {
        setSelectedPresetId(loaded.provider);
      }
    });
  }, []);

  const locale = resolveUiLocale(settings.uiLocale);
  const t = useMemo(() => getUiStrings(settings.uiLocale), [settings.uiLocale]);

  const currentPreset = useMemo(
    () => PROVIDER_PRESETS.find((p) => p.id === selectedPresetId) ?? PROVIDER_PRESETS[0],
    [selectedPresetId],
  );

  const currentPresetDisplay = useMemo(() => {
    if (locale === 'en' && PRESET_EN_LABELS[currentPreset.id]) {
      return PRESET_EN_LABELS[currentPreset.id];
    }
    return { label: currentPreset.label, note: currentPreset.note };
  }, [currentPreset, locale]);

  const sourceOptions = useMemo<DropdownOption[]>(() => {
    const items: DropdownOption[] = [
      {
        value: AUTO_OCR_LANG_CODE,
        label: t.autoOptionTitle,
        sublabel: t.autoOptionSub,
        badge: t.recommendedBadge,
      },
    ];
    for (const lang of OCR_LANGUAGES) {
      const [main, rest] = lang.label.split(' (');
      items.push({
        value: lang.code,
        label: locale === 'en' ? lang.code.toUpperCase() : main,
        sublabel: locale === 'en' ? main : rest ? rest.replace(/\)$/, '') : lang.code,
        badge: lang.code.split('+')[0].toUpperCase(),
      });
    }
    return items;
  }, [locale, t]);

  const targetOptions = useMemo<DropdownOption[]>(
    () =>
      TARGET_LANGUAGES.map((lang) => {
        const [main, rest] = lang.label.split(' (');
        return {
          value: lang.code,
          label: main,
          sublabel: rest ? rest.replace(/\)$/, '') : lang.code,
          badge: lang.rtl ? 'RTL' : lang.code.toUpperCase(),
        };
      }),
    [],
  );

  const presetOptions = useMemo<DropdownOption[]>(
    () =>
      PROVIDER_PRESETS.map((preset) => {
        const display =
          locale === 'en' && PRESET_EN_LABELS[preset.id]
            ? PRESET_EN_LABELS[preset.id]
            : { label: preset.label, note: preset.note };
        return {
          value: preset.id,
          label: display.label.split(' (')[0],
          sublabel: display.note,
          badge: preset.requiresKey ? t.apiBadge : t.freeLocalBadge,
        };
      }),
    [locale, t],
  );

  function handlePresetChange(presetId: string) {
    setSelectedPresetId(presetId);
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSettings((prev) => ({
      ...prev,
      provider: preset.provider,
      baseUrl: preset.baseUrl,
      model: preset.model,
    }));
  }

  async function handleToggleUiLocale() {
    const nextLocale = locale === 'zh' ? 'en' : 'zh';
    const next = { ...settings, uiLocale: nextLocale as 'en' | 'zh' };
    setSettings(next);
    await saveSettings({ uiLocale: nextLocale });
  }

  async function handleCheckOcrHealth() {
    setHealthState({ checking: true });
    try {
      const res = await requestCheckLocalOcrHealth(settings.ocrServerUrl);
      setHealthState({ checking: false, ok: res.ok, message: res.message });
    } catch (err) {
      setHealthState({
        checking: false,
        ok: false,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async function handleSave() {
    const cleanTargetLang = settings.targetLang.trim() || DEFAULT_SETTINGS.targetLang;
    const cleanOcrLang = settings.ocrLang.trim() || AUTO_OCR_LANG_CODE;
    const saved = await saveSettings({
      ...settings,
      targetLang: cleanTargetLang,
      ocrLang: cleanOcrLang,
    });
    setSettings(saved);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  }

  const isMock = settings.provider === 'mock';
  const isCustomTarget = !isPresetTargetLang(settings.targetLang);
  const isCustomOcr = !isPresetOcrLang(settings.ocrLang);
  const sourceDisplayLabel =
    settings.ocrLang === AUTO_OCR_LANG_CODE
      ? t.autoDetectLabel
      : locale === 'en'
        ? settings.ocrLang.toUpperCase()
        : getOcrLangShortLabel(settings.ocrLang);

  return (
    <div className="popup" onClick={() => setActivePopover(null)}>
      <header className="header">
        <div className="brand">
          <div className="logo">{locale === 'zh' ? '译' : 'IL'}</div>
          <div>
            <h1>ImgLingo</h1>
            <p>{t.appSubtitle}</p>
          </div>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="locale-btn"
            onClick={() => void handleToggleUiLocale()}
            title="Switch UI Language (English / 中文)"
          >
            {locale === 'zh' ? 'EN' : '中文'}
          </button>
          <div className="status-chip" title={t.smartRouteTooltip}>
            <span className="status-dot" />
            <span>{t.smartRouteChip}</span>
          </div>
        </div>
      </header>

      {/* Hero Language Card */}
      <section className="card popover-anchor">
        <div className="card-title">
          <span>{t.langCardTitle}</span>
          <span className="card-sub">{t.langCardSub}</span>
        </div>

        <div className="lang-flow">
          <button
            type="button"
            className={`picker-trigger${activePopover === 'source' ? ' open' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setActivePopover((prev) => (prev === 'source' ? null : 'source'));
            }}
          >
            <span className="picker-trigger-text">{sourceDisplayLabel}</span>
            <span className="picker-trigger-right">
              <span className="auto-tag">
                {settings.ocrLang === AUTO_OCR_LANG_CODE ? t.autoTag : t.manualTag}
              </span>
              <span className="picker-caret">▾</span>
            </span>
          </button>

          <div className="arrow-badge">→</div>

          <button
            type="button"
            className={`picker-trigger${activePopover === 'target' ? ' open' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setActivePopover((prev) => (prev === 'target' ? null : 'target'));
            }}
          >
            <span className="picker-trigger-text">
              {getTargetLangShortLabel(settings.targetLang)}
            </span>
            <span className="picker-trigger-right">
              <span className="picker-caret">▾</span>
            </span>
          </button>
        </div>

        <SearchablePopover
          open={activePopover === 'source'}
          onClose={() => setActivePopover(null)}
          options={sourceOptions}
          value={settings.ocrLang}
          onSelect={(val) => setSettings((prev) => ({ ...prev, ocrLang: val }))}
          searchPlaceholder={t.sourceSearchPlaceholder}
          customOptionLabel={t.sourceCustomLabel}
          customInputPlaceholder={t.sourceCustomPlaceholder}
          isCustomValue={isCustomOcr}
          onCustomCommit={(custom) => setSettings((prev) => ({ ...prev, ocrLang: custom }))}
          emptyHint={t.emptySearchHint}
          confirmLabel={t.confirmBtn}
        />

        <SearchablePopover
          open={activePopover === 'target'}
          onClose={() => setActivePopover(null)}
          options={targetOptions}
          value={settings.targetLang}
          onSelect={(val) => setSettings((prev) => ({ ...prev, targetLang: val }))}
          searchPlaceholder={t.targetSearchPlaceholder}
          customOptionLabel={t.targetCustomLabel}
          customInputPlaceholder={t.targetCustomPlaceholder}
          isCustomValue={isCustomTarget}
          onCustomCommit={(custom) =>
            setSettings((prev) => ({ ...prev, targetLang: custom }))
          }
          emptyHint={t.emptySearchHint}
          confirmLabel={t.confirmBtn}
        />
      </section>

      {/* Model Configuration Card */}
      <section className="card popover-anchor">
        <div className="card-title">
          <span>{t.modelCardTitle}</span>
          <span className="card-sub">{t.modelCardSub}</span>
        </div>

        <button
          type="button"
          className={`picker-trigger${activePopover === 'preset' ? ' open' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setActivePopover((prev) => (prev === 'preset' ? null : 'preset'));
          }}
        >
          <span className="picker-trigger-text">{currentPresetDisplay.label}</span>
          <span className="picker-trigger-right">
            <span className="picker-caret">▾</span>
          </span>
        </button>

        <SearchablePopover
          open={activePopover === 'preset'}
          onClose={() => setActivePopover(null)}
          options={presetOptions}
          value={selectedPresetId}
          onSelect={(id) => handlePresetChange(id)}
          searchPlaceholder={t.presetSearchPlaceholder}
          emptyHint={t.emptySearchHint}
          confirmLabel={t.confirmBtn}
        />

        <div className="hint-line">{currentPresetDisplay.note}</div>

        {!isMock && (
          <>
            {currentPreset.requiresKey && (
              <div className="field">
                <label htmlFor="apiKey">{t.apiKeyLabel}</label>
                <div className="input-row">
                  <input
                    id="apiKey"
                    type={showKey ? 'text' : 'password'}
                    value={settings.apiKey}
                    onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                    placeholder="sk-... / AIza..."
                  />
                  <button
                    type="button"
                    className="soft-btn"
                    onClick={() => setShowKey((v) => !v)}
                  >
                    {showKey ? t.hide : t.show}
                  </button>
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="model">{t.modelNameLabel}</label>
              <input
                id="model"
                type="text"
                value={settings.model}
                onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                placeholder="deepseek-chat / gemini-2.5-flash"
              />
            </div>

            <div className="field">
              <label htmlFor="baseUrl">{t.baseUrlLabel}</label>
              <input
                id="baseUrl"
                type="text"
                value={settings.baseUrl}
                onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
              />
            </div>
          </>
        )}
      </section>

      {/* Progressive Disclosure: Advanced Settings Accordion */}
      <button
        type="button"
        className="accordion-trigger"
        onClick={() => setShowAdvanced((v) => !v)}
      >
        <span>{t.advancedTitle}</span>
        <span className={`chevron${showAdvanced ? ' open' : ''}`}>▼</span>
      </button>

      {showAdvanced && (
        <section className="card">
          <div className="field">
            <label>{t.bitmapStrategyLabel}</label>
            <div className="seg-group">
              <button
                type="button"
                className={`seg-btn${settings.pipelineMode !== 'vlm' ? ' active' : ''}`}
                onClick={() =>
                  setSettings({
                    ...settings,
                    pipelineMode: 'auto' as TranslationPipelineMode,
                  })
                }
              >
                {t.strategyAuto}
              </button>
              <button
                type="button"
                className={`seg-btn${settings.pipelineMode === 'vlm' ? ' active' : ''}`}
                onClick={() =>
                  setSettings({
                    ...settings,
                    pipelineMode: 'vlm' as TranslationPipelineMode,
                  })
                }
              >
                {t.strategyVlm}
              </button>
            </div>
          </div>

          {settings.pipelineMode !== 'vlm' && (
            <>
              <div className="field">
                <label>{t.ocrEngineLabel}</label>
                <div className="seg-group">
                  <button
                    type="button"
                    className={`seg-btn${settings.ocrEngine === 'browser-wasm' ? ' active' : ''}`}
                    onClick={() =>
                      setSettings({ ...settings, ocrEngine: 'browser-wasm' as OcrEngineType })
                    }
                  >
                    {t.ocrBrowser}
                  </button>
                  <button
                    type="button"
                    className={`seg-btn${settings.ocrEngine === 'local-onnx' ? ' active' : ''}`}
                    onClick={() =>
                      setSettings({ ...settings, ocrEngine: 'local-onnx' as OcrEngineType })
                    }
                  >
                    {t.ocrLocalOnnx}
                  </button>
                </div>
              </div>

              {settings.ocrEngine === 'local-onnx' && (
                <>
                  <div className="field">
                    <label htmlFor="ocrServerUrl">{t.ocrServerUrlLabel}</label>
                    <div className="input-row">
                      <input
                        id="ocrServerUrl"
                        type="text"
                        value={settings.ocrServerUrl}
                        onChange={(e) =>
                          setSettings({ ...settings, ocrServerUrl: e.target.value })
                        }
                        placeholder="http://127.0.0.1:18765"
                      />
                      <button
                        type="button"
                        className="soft-btn"
                        onClick={() => void handleCheckOcrHealth()}
                        disabled={healthState.checking}
                      >
                        {healthState.checking ? t.checkingServer : t.checkServer}
                      </button>
                    </div>
                  </div>
                  {healthState.message ? (
                    <div className={`health-pill ${healthState.ok ? 'ok' : 'err'}`}>
                      {healthState.message}
                    </div>
                  ) : (
                    <div className="hint-line">
                      {t.startCmdPrefix}
                      <code>python ocr-server/server.py</code>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          <label className="switch-row">
            <span>{t.toggleHoverLabel}</span>
            <span className="switch">
              <input
                type="checkbox"
                checked={settings.enableHoverBadge}
                onChange={(e) =>
                  setSettings({ ...settings, enableHoverBadge: e.target.checked })
                }
              />
              <span className="slider" />
            </span>
          </label>

          <label className="switch-row">
            <span>{t.toggleSvgLabel}</span>
            <span className="switch">
              <input
                type="checkbox"
                checked={settings.enableSvgTranslation}
                onChange={(e) =>
                  setSettings({ ...settings, enableSvgTranslation: e.target.checked })
                }
              />
              <span className="slider" />
            </span>
          </label>

          <div className="field">
            <label htmlFor="minImageSize">
              <span>{t.minImgSizeLabel}</span>
              <span>{settings.minImageSize}px</span>
            </label>
            <input
              id="minImageSize"
              type="range"
              min={60}
              max={320}
              step={20}
              value={settings.minImageSize}
              onChange={(e) =>
                setSettings({ ...settings, minImageSize: Number(e.target.value) })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="customPrompt">{t.customPromptLabel}</label>
            <textarea
              id="customPrompt"
              value={settings.customPrompt}
              onChange={(e) => setSettings({ ...settings, customPrompt: e.target.value })}
              placeholder={t.customPromptPlaceholder}
            />
          </div>
        </section>
      )}

      <div className="footer">
        <button
          type="button"
          className={`primary-btn${savedToast ? ' saved' : ''}`}
          onClick={() => void handleSave()}
        >
          {savedToast ? t.savedBtn : t.saveBtn}
        </button>
        <div className="shortcut-tip">
          {t.shortcutTipPrefix}
          <kbd>Alt</kbd>
          {t.shortcutTipMiddle}
          {t.shortcutTipSuffix}
        </div>
      </div>
    </div>
  );
}
