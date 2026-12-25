import { useEffect, useState } from 'react';
import { BookmarkPlus, Search, X } from 'lucide-react';
import { ageMonthsToBirthDate, birthDateToAgeMonths } from '../lib/growth';
import type { ChildProfile, GenRankCategory, Sex } from '../types';

interface ChildInputBarProps {
  child: ChildProfile;
  onChangeChild: (next: ChildProfile) => void;
  categories: GenRankCategory[];
  activeCategorySlug: string;
  onSelectCategory: (slug: string) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  onSaveGrowthLog: () => void;
  justSavedLog: boolean;
}

export function ChildInputBar({
  child,
  onChangeChild,
  categories,
  activeCategorySlug,
  onSelectCategory,
  searchQuery,
  onChangeSearch,
  onSaveGrowthLog,
  justSavedLog,
}: ChildInputBarProps) {
  const [ageInputMode, setAgeInputMode] = useState<'months' | 'birthDate'>('months');
  const [ageDraft, setAgeDraft] = useState<string>(() => String(Math.round(child.ageMonths)));
  const [heightDraft, setHeightDraft] = useState<string>(() => String(child.heightCm));
  const [weightDraft, setWeightDraft] = useState<string>(() => String(child.weightKg));
  const [editingField, setEditingField] = useState<'age' | 'height' | 'weight' | null>(null);

  // Sync local drafts when child changes externally (e.g. loading a saved growth log or birthdate change)
  useEffect(() => {
    if (editingField !== 'age') setAgeDraft(String(Math.round(child.ageMonths)));
  }, [child.ageMonths, editingField]);

  useEffect(() => {
    if (editingField !== 'height') setHeightDraft(String(child.heightCm));
  }, [child.heightCm, editingField]);

  useEffect(() => {
    if (editingField !== 'weight') setWeightDraft(String(child.weightKg));
  }, [child.weightKg, editingField]);

  const updateSex = (sex: Sex) => onChangeChild({ ...child, sex });

  const handleAgeChange = (raw: string) => {
    setAgeDraft(raw);
    if (raw.trim() === '') return;
    const val = Number(raw);
    if (Number.isNaN(val)) return;
    if (val >= 0 && val <= 216) {
      const rounded = Math.round(val);
      onChangeChild({
        ...child,
        ageMonths: rounded,
        birthDate: ageMonthsToBirthDate(rounded),
      });
    }
  };

  const commitAge = () => {
    setEditingField(null);
    const trimmed = ageDraft.trim();
    if (trimmed === '' || Number.isNaN(Number(trimmed))) {
      setAgeDraft(String(Math.round(child.ageMonths)));
      return;
    }
    const clamped = Math.max(0, Math.min(216, Math.round(Number(trimmed))));
    setAgeDraft(String(clamped));
    onChangeChild({
      ...child,
      ageMonths: clamped,
      birthDate: ageMonthsToBirthDate(clamped),
    });
  };

  const updateBirthDate = (birthDate: string) => {
    const ageMonths = birthDateToAgeMonths(birthDate);
    setAgeDraft(String(Math.round(ageMonths)));
    onChangeChild({
      ...child,
      birthDate,
      ageMonths,
    });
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

  const commitHeight = () => {
    setEditingField(null);
    const trimmed = heightDraft.trim();
    if (trimmed === '' || Number.isNaN(Number(trimmed))) {
      setHeightDraft(String(child.heightCm));
      return;
    }
    const clamped = Math.max(40, Math.min(190, Math.round(Number(trimmed) * 10) / 10));
    setHeightDraft(String(clamped));
    onChangeChild({ ...child, heightCm: clamped });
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

  const commitWeight = () => {
    setEditingField(null);
    const trimmed = weightDraft.trim();
    if (trimmed === '' || Number.isNaN(Number(trimmed))) {
      setWeightDraft(String(child.weightKg));
      return;
    }
    const clamped = Math.max(2, Math.min(95, Math.round(Number(trimmed) * 10) / 10));
    setWeightDraft(String(clamped));
    onChangeChild({ ...child, weightKg: clamped });
  };

  return (
    <section
      aria-label="우리 아이 성장 정보 입력"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-5"
    >
      {/* Category tabs: mobile horizontal scroll strip with 44px touch targets */}
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5DFD3] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0" role="tablist" aria-label="육아용품 카테고리">
          {categories.map((cat) => {
            const active = cat.slug === activeCategorySlug;
            return (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.slug)}
                className={`min-h-[44px] px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        <button
          type="button"
          onClick={onSaveGrowthLog}
          className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-xs font-medium text-[#1B4332] border border-[#E5DFD3] hover:bg-[#F4EFE6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="w-4 h-4" strokeWidth={1.6} />
          <span>{justSavedLog ? '기록 저장됨' : '성장 기록 저장'}</span>
        </button>
      </div>

      {/* Child measurements grid */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4 pt-4">
        {/* Sex segmented selector */}
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <label className="block text-xs text-[#545B56] mb-1.5">성별</label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4EFE6] rounded-lg">
            <button
              type="button"
              onClick={() => updateSex('male')}
              className={`min-h-[38px] text-sm font-medium rounded-md transition-colors cursor-pointer ${
                child.sex === 'male'
                  ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                  : 'text-[#545B56] hover:text-[#1F2421]'
              }`}
            >
              남아
            </button>
            <button
              type="button"
              onClick={() => updateSex('female')}
              className={`min-h-[38px] text-sm font-medium rounded-md transition-colors cursor-pointer ${
                child.sex === 'female'
                  ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                  : 'text-[#545B56] hover:text-[#1F2421]'
              }`}
            >
              여아
            </button>
          </div>
        </div>

        {/* Age input: toggle months vs birthDate */}
        <div className="col-span-2 sm:col-span-1 lg:col-span-3">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="child-age-input" className="text-xs text-[#545B56]">
              {ageInputMode === 'months' ? '현재 월령 (개월)' : '생년월일'}
            </label>
            <button
              type="button"
              onClick={() => setAgeInputMode(ageInputMode === 'months' ? 'birthDate' : 'months')}
              className="text-xs text-[#1B4332] underline underline-offset-2 cursor-pointer"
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
                onBlur={commitAge}
                className="w-full min-h-[46px] px-3 pr-11 bg-[#FBF8F3] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E746F]">
                개월
              </span>
            </div>
          ) : (
            <input
              id="child-age-input"
              type="date"
              value={child.birthDate}
              onChange={(e) => updateBirthDate(e.target.value)}
              className="w-full min-h-[46px] px-3 bg-[#FBF8F3] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
            />
          )}
        </div>

        {/* Height */}
        <div className="col-span-1 lg:col-span-2">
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
              onBlur={commitHeight}
              className="w-full min-h-[46px] px-3 pr-9 bg-[#FBF8F3] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E746F]">
              cm
            </span>
          </div>
        </div>

        {/* Weight */}
        <div className="col-span-1 lg:col-span-2">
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
              onBlur={commitWeight}
              className="w-full min-h-[46px] px-3 pr-9 bg-[#FBF8F3] border border-[#D2C9B8] rounded-lg text-sm font-semibold text-[#1F2421] tabular-nums"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E746F]">
              kg
            </span>
          </div>
        </div>

        {/* Search input */}
        <div className="col-span-2 lg:col-span-3">
          <label htmlFor="product-search-input" className="block text-xs text-[#545B56] mb-1.5">
            모델·브랜드 검색
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#6E746F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.6}
            />
            <input
              id="product-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="예: 요요, 클라우드, 브라이택스"
              className="w-full min-h-[46px] pl-9 pr-9 bg-[#FBF8F3] border border-[#D2C9B8] rounded-lg text-sm text-[#1F2421] placeholder:text-[#868C87]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="검색어 지우기"
                onClick={() => onChangeSearch('')}
                className="w-8 h-8 flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-[#545B56] hover:text-[#1F2421] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.6} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile save action */}
      <div className="sm:hidden mt-3 pt-3 border-t border-[#E5DFD3]">
        <button
          type="button"
          onClick={onSaveGrowthLog}
          className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-sm font-medium text-[#1B4332] bg-[#F4EFE6] rounded-lg cursor-pointer"
        >
          <BookmarkPlus className="w-4 h-4" strokeWidth={1.6} />
          <span>{justSavedLog ? '우리 아이 성장 기록이 저장되었습니다' : '우리 아이 성장 기록 저장'}</span>
        </button>
      </div>
    </section>
  );
}
