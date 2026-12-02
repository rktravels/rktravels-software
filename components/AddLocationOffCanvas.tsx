"use client";

import { useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { OffCanvas } from "@/components/OffCanvas";
import { SearchableSelect } from "@/components/SearchableSelect";
import { IosSpinner } from "@/components/IosSpinner";
import { ALL_INDIA_STATES_DATA } from "@/lib/locations-data";

export interface SavedLocationResult {
  id: string;
  name: string;
  state: string;
  stateCode: string;
  isActive: boolean;
}

interface AddLocationOffCanvasProps {
  isOpen: boolean;
  onClose: () => void;
  initialName?: string;
  onLocationSaved: (location: SavedLocationResult) => void;
}

function AddLocationForm({
  initialName,
  onClose,
  onLocationSaved,
}: {
  initialName: string;
  onClose: () => void;
  onLocationSaved: (location: SavedLocationResult) => void;
}) {
  const [name, setName] = useState(initialName);
  const [state, setState] = useState("Telangana");
  const [stateCode, setStateCode] = useState("TS");
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleStateChange = (stName: string) => {
    setState(stName);
    const found = ALL_INDIA_STATES_DATA.find(
      (s) => s.name.toLowerCase() === stName.toLowerCase()
    );
    if (found) {
      setStateCode(found.code);
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Please enter Location / City Name.");
      return;
    }
    if (!state.trim()) {
      setFormError("Please select a State.");
      return;
    }
    if (!stateCode.trim()) {
      setFormError("Please enter State Code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const trimmedName = name.trim();
      const trimmedState = state.trim();
      const normalizedCode = stateCode.trim().toUpperCase();

      const docRef = await addDoc(collection(db, "locations"), {
        name: trimmedName,
        cityName: trimmedName,
        state: trimmedState,
        stateName: trimmedState,
        stateCode: normalizedCode,
        isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      onLocationSaved({
        id: docRef.id,
        name: trimmedName,
        state: trimmedState,
        stateCode: normalizedCode,
        isActive,
      });
      onClose();
    } catch (err: unknown) {
      console.error("Error saving location:", err);
      setFormError(
        err instanceof Error ? err.message : "Failed to save location."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSaveLocation} className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="p-3 bg-rose-50 border border-rose-200 rounded-[6px] text-xs text-rose-800 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <div className="space-y-3.5">
        {/* 1. Name */}
        <div>
          <label className="block text-[10px] font-medium text-slate-700 mb-1 uppercase tracking-wide">
            Name <span className="text-[#f16623]">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hyderabad, Warangal, Pune"
            className="w-full h-[34px] max-h-[34px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-[6px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white transition"
          />
        </div>

        {/* 2. State Dropdown List */}
        <div>
          <label className="block text-[10px] font-medium text-slate-700 mb-1 uppercase tracking-wide">
            State <span className="text-[#f16623]">*</span>
          </label>
          <SearchableSelect
            options={ALL_INDIA_STATES_DATA.map((st) => ({
              value: st.name,
              label: `${st.name} (${st.code})`,
            }))}
            value={state}
            onChange={handleStateChange}
            placeholder="Select State..."
          />
        </div>

        {/* 3. State Code */}
        <div>
          <label className="block text-[10px] font-medium text-slate-700 mb-1 uppercase tracking-wide">
            State Code <span className="text-[#f16623]">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={4}
            value={stateCode}
            onChange={(e) => setStateCode(e.target.value.toUpperCase())}
            placeholder="e.g. TS, MH, KA, DL"
            className="w-full h-[34px] max-h-[34px] px-3 text-xs font-mono uppercase bg-slate-50 border border-slate-200 rounded-[6px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#f16623] focus:bg-white transition"
          />
        </div>

        {/* 4. Active or Inactive Toggle Button */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-[6px] flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-800 block">
              Status: {isActive ? "Active" : "Inactive"}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              Active locations can be chosen for bookings and dispatch routes.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsActive(!isActive)}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 cursor-pointer ${
              isActive ? "bg-[#f16623]" : "bg-slate-300"
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
                isActive ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* 5. Save Button */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="h-[34px] px-3.5 rounded-[6px] border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-normal transition cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-[34px] px-4 rounded-[6px] bg-[#f16623] text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-xs shadow-[#f16623]/25 hover:bg-[#d95318] disabled:opacity-50 transition cursor-pointer"
        >
          {isSubmitting ? (
            <IosSpinner className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Check className="w-3.5 h-3.5" />
          )}
          <span>Save Location</span>
        </button>
      </div>
    </form>
  );
}

export function AddLocationOffCanvas({
  isOpen,
  onClose,
  initialName = "",
  onLocationSaved,
}: AddLocationOffCanvasProps) {
  return (
    <OffCanvas
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      zIndexClassName="z-[60]"
      title="Add Location"
      subtitle="Specify name, state, state code, and status."
    >
      {isOpen && (
        <AddLocationForm
          key={initialName}
          initialName={initialName}
          onClose={onClose}
          onLocationSaved={onLocationSaved}
        />
      )}
    </OffCanvas>
  );
}
