// 역할: 아이 성별·월령·키·몸무게·이름(선택) 1줄 요약 바 및 펼침형 입력 폼 컴포넌트
import { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Pencil } from 'lucide-react';
import { ageMonthsToBirthDate, birthDateToAgeMonths } from '../lib/growth';
import type { ChildProfile, GenRankCategory, Sex } from '../types';

interface ChildInputBarProps {
  child: ChildProfile;
  onChangeChild: (next: ChildProfile) => void;
  categories: GenRankCategory[];
  activeCategorySlug: string;
  onSelectCategory: (slug: string) => void;
  onSaveGrowthLog: () => void;
  justSavedLog: boolean;
}

export function ChildInputBar({
  child,
  onChangeChild,
  categories,
  activeCategorySlug,
  onSelectCategory,
  onSaveGrowthLog,
  justSavedLog,
}: ChildInputBarProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [ageInputMode, setAgeInputMode] = useState<'months' | 'birthDate'>('months');

  // Local draft state for smooth editing without mid-keystroke clamping
  const [nameDraft, setNameDraft] = useState<string>(child.name ?? '');
  const [sexDraft, setSexDraft] = useState<Sex>(child.sex);
  const [birthDateDraft, setBirthDateDraft] = useState<string>(child.birthDate);
  const [ageDraft, setAgeDraft] = useState<string>(() => String(Math.round(child.ageMonths)));
  const [heightDraft, setHeightDraft] = useState<string>(() => String(child.heightCm));
  const [weightDraft, setWeightDraft] = useState<string>(() => String(child.weightKg));
  const [editingField, setEditingField] = useState<'age' | 'height' | 'weight' | null>(null);

  useEffect(() => {
    setNameDraft(child.name ?? '');
  }, [child.name]);

  useEffect(() => {
    setSexDraft(child.sex);
  }, [child.sex]);

  useEffect(() => {
    setBirthDateDraft(child.birthDate);
  }, [child.birthDate]);

  useEffect(() => {
    if (editingField !== 'age') setAgeDraft(String(Math.round(child.ageMonths)));
  }, [child.ageMonths, editingField]);

  useEffect(() => {
    if (editingField !== 'height') setHeightDraft(String(child.heightCm));
  }, [child.heightCm, editingField]);

  useEffect(() => {
    if (editingField !== 'weight') setWeightDraft(String(child.weightKg));
  }, [child.weightKg, editingField]);

  const handleOpenEdit = () => {
    setSexDraft(child.sex);
    setBirthDateDraft(child.birthDate);
    setAgeDraft(String(Math.round(child.ageMonths)));
    setHeightDraft(String(child.heightCm));
    setWeightDraft(String(child.weightKg));
    setIsExpanded(true);
  };

  const handleSexChange = (sex: Sex) => {
    setSexDraft(sex);
    onChangeChild({ ...child, sex });
  };

  const handleAgeChange = (raw: string) => {
    setAgeDraft(raw);
    if (raw.trim() === '') return;
    const val = Number(raw);
    if (Number.isNaN(val)) return;
    if (val >= 0 && val <= 216) {
      const rounded = Math.round(val);
      const nextBirth = ageMonthsToBirthDate(rounded);
      setBirthDateDraft(nextBirth);
      onChangeChild({ ...child, ageMonths: rounded, birthDate: nextBirth });
    }
  };

  const handleBirthDateChange = (birthDate: string) => {
    setBirthDateDraft(birthDate);
    const ageMonths = birthDateToAgeMonths(birthDate);
    setAgeDraft(String(Math.round(ageMonths)));
    onChangeChild({ ...child, birthDate, ageMonths });
  };

  const handleHeightChange = (raw: string) => {
    setHeightDraft(raw);
    if (raw.trim() === '' || raw.endsWith('.')) return;
    const val = Number(raw);
    if (Number.isNaN(val)) return;
    if (val >= 40 && val <= 190) {
      onChangeChild({ ...child, heightCm: Math.round(val * 10) / 10 });
    }
  };

  const handleWeightChange = (raw: string) => {
    setWeightDraft(raw);
    if (raw.trim() === '' || raw.endsWith('.')) return;
    const val = Number(raw);
    if (Number.isNaN(val)) return;
    if (val >= 2 && val <= 95) {
      onChangeChild({ ...child, weightKg: Math.round(val * 10) / 10 });
    }
  };

  const handleApplyAndCollapse = () => {
    setEditingField(null);

    const parsedAge = Number(ageDraft.trim());
    const nextAge =
      ageDraft.trim() !== '' && !Number.isNaN(parsedAge)
        ? Math.max(0, Math.min(216, Math.round(parsedAge)))
        : child.ageMonths;

    const parsedHeight = Number(heightDraft.trim());
    const nextHeight =
      heightDraft.trim() !== '' && !Number.isNaN(parsedHeight)
        ? Math.max(40, Math.min(190, Math.round(parsedHeight * 10) / 10))
        : child.heightCm;

    const parsedWeight = Number(weightDraft.trim());
    const nextWeight =
      weightDraft.trim() !== '' && !Number.isNaN(parsedWeight)
        ? Math.max(2, Math.min(95, Math.round(parsedWeight * 10) / 10))
        : child.weightKg;

    const nextBirth =
      ageInputMode === 'birthDate' ? birthDateDraft : ageMonthsToBirthDate(nextAge);

    setAgeDraft(String(Math.round(nextAge)));
    setHeightDraft(String(nextHeight));
    setWeightDraft(String(nextWeight));

    onChangeChild({
      name: nameDraft.trim() || undefined,
      sex: sexDraft,
      ageMonths: nextAge,
      birthDate: nextBirth,
      heightCm: nextHeight,
      weightKg: nextWeight,
    });
    setIsExpanded(false);
  };

  return (
    <section
      aria-label="우리 아이 성장 정보 요약 및 입력"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl overflow-hidden"
    >
      {/* Top compact row: Thin 1-line summary bar + category selector */}
      <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Category tabs: always accessible in 1 tap */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
          role="tablist"
          aria-label="육아용품 카테고리"
        >
          {categories.map((cat) => {
            const active = cat.slug === activeCategorySlug;
            return (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.slug)}
                className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1B4332] text-[#FFFFFF]'
                    : 'bg-[#F4EFE6] text-[#545B56] hover:text-[#1F2421]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Thin 1-line child summary + [수정] button */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5 min-w-0">
          <p className="text-xs sm:text-sm font-medium text-[#1F2421] tabular-nums truncate">
            {child.name?.trim() ? `${child.name.trim()} · ` : ''}
            {child.sex === 'male' ? '남아' : '여아'} · {Math.round(child.ageMonths)}개월 ·{' '}
            {child.heightCm}cm · {child.weightKg}kg
          </p>
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => (isExpanded ? handleApplyAndCollapse() : handleOpenEdit())}
            className={`inline-flex items-center gap-1 min-h-[44px] sm:min-h-[38px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isExpanded
                ? 'bg-[#1B4332] text-[#FFFFFF] border-[#1B4332]'
                : 'bg-[#FBF8F3] text-[#1B4332] border-[#D2C9B8] hover:bg-[#F4EFE6]'
            }`}
          >
            {isExpanded ? (
              <>
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
                <span>적용</span>
              </>
            ) : (
              <>
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>수정</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Smooth collapsible input form */}
      <div
        className={`grid transition-all duration-200 ease-out ${
          isExpanded ? 'grid-rows-[1fr] opacity-100 border-t border-[#E5DFD3]' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="p-4 sm:p-5 bg-[#FBF8F3]/60 space-y-4">
            {/* Optional child name for personalized graduation share card */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
              <label htmlFor="child-name-input" className="text-xs text-[#545B56] whitespace-nowrap shrink-0">
                아이 이름 (선택 · 공유 카드 표시)
              </label>
              <input
                id="child-name-input"
                type="text"
                maxLength={16}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyAndCollapse();
                }}
                placeholder="비우면 '우리 아이'로 표시"
                className="w-full sm:max-w-[240px] min-h-[44px] px-3 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-sm text-[#1F2421] placeholder:text-[#868C87]"
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
              {/* Sex */}
              <div className="col-span-2 sm:col-span-1 lg:col-span-3">
                <label className="block text-xs text-[#545B56] mb-1.5">성별</label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4EFE6] rounded-lg">
                  <button
                    type="button"
                    onClick={() => handleSexChange('male')}
                    className={`min-h-[44px] text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      sexDraft === 'male'
                        ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                        : 'text-[#545B56] hover:text-[#1F2421]'
                    }`}
                  >
                    남아
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSexChange('female')}
                    className={`min-h-[44px] text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      sexDraft === 'female'
                        ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                        : 'text-[#545B56] hover:text-[#1F2421]'
                    }`}
                  >
                    여아
                  </button>
                </div>
              </div>

              {/* Age / Birthdate */}
              <div className="col-span-2 sm:col-span-1 lg:col-span-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="child-age-input" className="text-xs text-[#545B56]">
                    {ageInputMode === 'months' ? '현재 월령 (개월)' : '생년월일'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setAgeInputMode(ageInputMode === 'months' ? 'birthDate' : 'months')}
                    className="min-h-[44px] sm:min-h-[28px] px-1 text-xs font-medium text-[#1B4332] underline underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    {ageInputMode === 'months' ? '생년월일 입력' : '개월 수 입력'}
                  </button>
                </div>
                {ageInputMode === 'months' ? (
                  <div className="relative">
                    <input
                      id="child-age-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={216}
                      step={1}
                      value={ageDraft}
                      onFocus={() => setEditingField('age')}
                      onChange={(e) => handleAgeChange(e.target.value)}
                      onBlur={() => setEditingField(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleApplyAndCollapse();
                      }}
                      className="w-full min-h-[46px] px-3 pr-11 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E746F]">
                      개월
                    </span>
                  </div>
                ) : (
                  <input
                    id="child-age-input"
                    type="date"
                    value={birthDateDraft}
                    onChange={(e) => handleBirthDateChange(e.target.value)}
                    className="w-full min-h-[46px] px-3 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
                  />
                )}
              </div>

              {/* Height */}
              <div className="col-span-1 lg:col-span-3">
                <label htmlFor="child-height-input" className="block text-xs text-[#545B56] mb-1.5">
                  현재 키
                </label>
                <div className="relative">
                  <input
                    id="child-height-input"
                    type="number"
                    inputMode="decimal"
                    min={40}
                    max={190}
                    step={0.5}
                    value={heightDraft}
                    onFocus={() => setEditingField('height')}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    onBlur={() => setEditingField(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleApplyAndCollapse();
                    }}
                    className="w-full min-h-[46px] px-3 pr-9 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E746F]">
                    cm
                  </span>
                </div>
              </div>

              {/* Weight */}
              <div className="col-span-1 lg:col-span-3">
                <label htmlFor="child-weight-input" className="block text-xs text-[#545B56] mb-1.5">
                  현재 몸무게
                </label>
                <div className="relative">
                  <input
                    id="child-weight-input"
                    type="number"
                    inputMode="decimal"
                    min={2}
                    max={95}
                    step={0.1}
                    value={weightDraft}
                    onFocus={() => setEditingField('weight')}
                    onChange={(e) => handleWeightChange(e.target.value)}
                    onBlur={() => setEditingField(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleApplyAndCollapse();
                    }}
                    className="w-full min-h-[46px] px-3 pr-9 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E746F]">
                    kg
                  </span>
                </div>
              </div>
            </div>

            {/* Action bar: Save log + Apply & collapse */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
              <button
                type="button"
                onClick={onSaveGrowthLog}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-xs sm:text-sm font-medium text-[#1B4332] bg-[#FFFFFF] border border-[#D2C9B8] hover:bg-[#F4EFE6] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4" strokeWidth={1.6} />
                <span>{justSavedLog ? '성장 기록 저장됨' : '우리 아이 성장 기록 저장'}</span>
              </button>

              <button
                type="button"
                onClick={handleApplyAndCollapse}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 text-sm font-semibold bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Check className="w-4 h-4" strokeWidth={2} />
                <span>적용 / 결과 보기</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
