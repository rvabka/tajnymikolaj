'use client';

import { useState } from 'react';

interface Participant {
  email: string;
  id: string;
}

interface Restriction {
  person1: string;
  person2: string;
}

export default function Home() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [currentEmail, setCurrentEmail] = useState('');
  const [dishes, setDishes] = useState<string[]>([]);
  const [currentDish, setCurrentDish] = useState('');
  const [restrictions, setRestrictions] = useState<Restriction[]>([]);
  const [selectedPerson1, setSelectedPerson1] = useState('');
  const [selectedPerson2, setSelectedPerson2] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [assignmentResults, setAssignmentResults] = useState<
    Array<{ giver: string; receiver: string; dish: string }>
  >([]);
  const [validationStats, setValidationStats] = useState<
    Array<{ email: string; count: number; isValid: boolean }>
  >([]);
  const [allValid, setAllValid] = useState(true);

  const addParticipant = () => {
    if (currentEmail && currentEmail.includes('@')) {
      const newParticipant = {
        email: currentEmail.trim(),
        id: Date.now().toString()
      };
      setParticipants([...participants, newParticipant]);
      setCurrentEmail('');
    }
  };

  const removeParticipant = (id: string) => {
    setParticipants(participants.filter(p => p.id !== id));
    setRestrictions(
      restrictions.filter(r => r.person1 !== id && r.person2 !== id)
    );
  };

  const addDish = () => {
    if (currentDish.trim()) {
      setDishes([...dishes, currentDish.trim()]);
      setCurrentDish('');
    }
  };

  const removeDish = (index: number) => {
    setDishes(dishes.filter((_, i) => i !== index));
  };

  const addRestriction = () => {
    if (
      selectedPerson1 &&
      selectedPerson2 &&
      selectedPerson1 !== selectedPerson2
    ) {
      if (participants.length === 3) {
        setMessage(
          '⚠️ Uwaga: Dla 3 osób z ograniczeniami losowanie może być niemożliwe! Zalecane minimum 4 osoby.'
        );
        setTimeout(() => setMessage(''), 5000);
      }

      const exists = restrictions.some(
        r =>
          (r.person1 === selectedPerson1 && r.person2 === selectedPerson2) ||
          (r.person1 === selectedPerson2 && r.person2 === selectedPerson1)
      );
      if (!exists) {
        setRestrictions([
          ...restrictions,
          { person1: selectedPerson1, person2: selectedPerson2 }
        ]);
      }
      setSelectedPerson1('');
      setSelectedPerson2('');
    }
  };

  const removeRestriction = (index: number) => {
    setRestrictions(restrictions.filter((_, i) => i !== index));
  };

  const handleDraw = async () => {
    if (participants.length < 3) {
      setMessage('❌ Potrzebujesz minimum 3 uczestników!');
      return;
    }
    if (dishes.length === 0) {
      setMessage('❌ Dodaj przynajmniej jedną potrawę!');
      return;
    }

    setLoading(true);
    setMessage('🎄 Losuję...');

    try {
      const payload = {
        participants,
        restrictions,
        dishes
      };

      const response = await fetch('/api/draw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('✅ ' + data.message);
        if (data.assignments) {
          setAssignmentResults(data.assignments);
          setValidationStats(data.validationStats || []);
          setAllValid(data.allValid ?? true);
        }
      } else {
        setMessage('❌ ' + data.error);
      }
    } catch (error) {
      setMessage('❌ Wystąpił błąd: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-emerald-50 via-red-50 to-green-50 relative overflow-hidden">
      {/* Dekoracje świąteczne w tle */}
      <div className="absolute inset-0 opacity-5 hidden md:block">
        <div className="absolute top-10 left-10 text-9xl">🎄</div>
        <div className="absolute top-20 right-20 text-8xl">🎅</div>
        <div className="absolute bottom-20 left-20 text-7xl">🎁</div>
        <div className="absolute bottom-10 right-10 text-9xl">⭐</div>
      </div>

      <div className="snowflakes" aria-hidden="true">
        {[...Array(15)].map((_, i) => (
          <div key={i} className="snowflake">
            ❅
          </div>
        ))}
      </div>

      <div className="relative z-10 container mx-auto px-3 sm:px-4 py-4 sm:py-8 max-w-4xl">
        <div className="text-center mb-6 sm:mb-8 animate-bounce-slow">
          <h1 className="text-3xl sm:text-5xl md:text-7xl font-bold bg-linear-to-r from-red-600 via-green-600 to-red-600 bg-clip-text text-transparent mb-2 sm:mb-4 drop-shadow-lg leading-tight">
            Losowanie Zosińskie 🎄
          </h1>
        </div>

        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 md:p-8 mb-6 sm:mb-8 border-2 sm:border-4 border-red-200">
          <div className="mb-6 sm:mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-3 sm:mb-4 flex items-center gap-2">
              <span>👥 Uczestnicy ({participants.length})</span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-2 mb-3 sm:mb-4">
              <input
                type="email"
                placeholder="Wpisz email uczestnika"
                value={currentEmail}
                onChange={e => setCurrentEmail(e.target.value)}
                onKeyPress={e => e.key === 'Enter' && addParticipant()}
                className="flex-1 px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-emerald-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent placeholder:text-gray-400 text-gray-800 bg-emerald-50/50 text-sm sm:text-base"
              />
              <button
                onClick={addParticipant}
                className="w-full sm:w-auto px-6 py-2.5 sm:py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-semibold transition-all hover:scale-105 shadow-md text-sm sm:text-base"
              >
                ➕ Dodaj
              </button>
            </div>
            <div className="space-y-2">
              {participants.map(p => (
                <div
                  key={p.id}
                  className="flex justify-between items-center bg-linear-to-r from-emerald-50 to-green-50 p-2.5 sm:p-3 rounded-xl border-2 border-emerald-200 hover:border-emerald-300 transition"
                >
                  <span className="text-gray-800 font-medium text-sm sm:text-base truncate mr-2">
                    {p.email}
                  </span>
                  <button
                    onClick={() => removeParticipant(p.id)}
                    className="text-red-600 hover:text-red-800 font-bold text-lg sm:text-xl hover:scale-110 transition shrink-0"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          {participants.length >= 2 && (
            <div className="mb-6 sm:mb-8 p-4 sm:p-6 bg-amber-50 rounded-xl border-2 border-amber-300">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-1 sm:mb-2 flex items-center gap-2">
                🚫 Ograniczenia
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">
                Wybierz osoby, które nie mogą na siebie trafić
              </p>
              <div className="flex gap-2 mb-3 sm:mb-4 flex-col sm:flex-row">
                <select
                  value={selectedPerson1}
                  onChange={e => setSelectedPerson1(e.target.value)}
                  className="flex-1 px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-amber-300 rounded-xl focus:ring-2 focus:ring-amber-500 text-gray-800 bg-white text-sm sm:text-base"
                >
                  <option value="">Wybierz osobę 1</option>
                  {participants.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.email}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedPerson2}
                  onChange={e => setSelectedPerson2(e.target.value)}
                  className="flex-1 px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-amber-300 rounded-xl focus:ring-2 focus:ring-amber-500 text-gray-800 bg-white text-sm sm:text-base"
                >
                  <option value="">Wybierz osobę 2</option>
                  {participants.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.email}
                    </option>
                  ))}
                </select>
                <button
                  onClick={addRestriction}
                  className="w-full sm:w-auto px-6 py-2.5 sm:py-3 bg-amber-600 text-white rounded-xl hover:bg-amber-700 font-semibold transition-all hover:scale-105 shadow-md text-sm sm:text-base"
                >
                  ➕
                </button>
              </div>
              <div className="space-y-2">
                {restrictions.map((r, index) => {
                  const p1 = participants.find(p => p.id === r.person1);
                  const p2 = participants.find(p => p.id === r.person2);
                  return (
                    <div
                      key={index}
                      className="flex justify-between items-center bg-amber-100 p-2.5 sm:p-3 rounded-xl border-2 border-amber-300"
                    >
                      <span className="text-gray-800 font-medium text-xs sm:text-base truncate mr-2">
                        {p1?.email} ↔ {p2?.email}
                      </span>
                      <button
                        onClick={() => removeRestriction(index)}
                        className="text-red-600 hover:text-red-800 font-bold text-lg sm:text-xl hover:scale-110 transition shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mb-6 sm:mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-3 sm:mb-4 flex items-center gap-2">
              🍽️ Potrawy Wigilijne ({dishes.length})
            </h2>
            <div className="flex flex-col sm:flex-row gap-2 mb-3 sm:mb-4">
              <input
                type="text"
                placeholder="Wpisz nazwę potrawy"
                value={currentDish}
                onChange={e => setCurrentDish(e.target.value)}
                onKeyPress={e => e.key === 'Enter' && addDish()}
                className="flex-1 px-3 sm:px-4 py-2.5 sm:py-3 border-2 border-rose-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent placeholder:text-gray-400 text-gray-800 bg-rose-50/50 text-sm sm:text-base"
              />
              <button
                onClick={addDish}
                className="w-full sm:w-auto px-6 py-2.5 sm:py-3 bg-rose-600 text-white rounded-xl hover:bg-rose-700 font-semibold transition-all hover:scale-105 shadow-md text-sm sm:text-base"
              >
                ➕ Dodaj
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dishes.map((dish, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center bg-linear-to-r from-rose-50 to-red-50 p-2.5 sm:p-3 rounded-xl border-2 border-rose-200 hover:border-rose-300 transition"
                >
                  <span className="text-gray-800 font-medium text-sm sm:text-base truncate mr-2">
                    {dish}
                  </span>
                  <button
                    onClick={() => removeDish(index)}
                    className="text-red-600 hover:text-red-800 font-bold text-lg sm:text-xl hover:scale-110 transition shrink-0"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={handleDraw}
            disabled={loading || participants.length < 3 || dishes.length === 0}
            className="w-full py-4 sm:py-5 bg-linear-to-r from-red-600 via-green-600 to-red-600 text-white text-lg sm:text-2xl font-bold rounded-xl sm:rounded-2xl hover:from-red-700 hover:via-green-700 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-[1.02] shadow-2xl border-2 sm:border-4 border-white mb-3 sm:mb-4"
          >
            {loading ? '🎁 Losuję...' : '🎄 LOSUJ I WYŚLIJ MAILE! 🎅'}
          </button>

          {message && (
            <div
              className={`mt-3 sm:mt-4 p-3 sm:p-5 rounded-xl sm:rounded-2xl text-center font-semibold text-sm sm:text-lg shadow-lg ${
                message.includes('✅')
                  ? 'bg-linear-to-r from-green-100 to-emerald-100 text-green-800 border-2 border-green-300'
                  : message.includes('⚠️')
                  ? 'bg-linear-to-r from-amber-100 to-yellow-100 text-amber-800 border-2 border-amber-300'
                  : 'bg-linear-to-r from-red-100 to-rose-100 text-red-800 border-2 border-red-300'
              }`}
            >
              {message}
            </div>
          )}

          {assignmentResults.length > 0 && (
            <>
              <div className="mt-4 p-4 sm:p-6 bg-linear-to-r from-blue-50 to-cyan-50 rounded-xl sm:rounded-2xl border-2 border-blue-300">
                <h3 className="text-lg sm:text-xl font-bold text-blue-800 mb-3 text-center flex items-center justify-center gap-2">
                  📊 Statystyki odbiorców
                </h3>
                <div className="space-y-2">
                  {validationStats.map((stat, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-lg border-2 ${
                        stat.isValid
                          ? 'bg-green-50 border-green-300'
                          : 'bg-red-50 border-red-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm sm:text-base">
                        <span className="text-xl">
                          {stat.isValid ? '✅' : '❌'}
                        </span>
                        <span className="font-medium text-gray-800 flex-1 truncate">
                          {stat.email}
                        </span>
                        <span
                          className={`font-bold ${
                            stat.isValid ? 'text-green-700' : 'text-red-700'
                          }`}
                        >
                          wylosowany {stat.count} raz(y)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  className={`mt-4 p-3 rounded-lg text-center font-bold ${
                    allValid
                      ? 'bg-green-100 text-green-800 border-2 border-green-400'
                      : 'bg-red-100 text-red-800 border-2 border-red-400'
                  }`}
                >
                  {allValid
                    ? '✅ Wszystkie osoby wylosowane dokładnie raz!'
                    : '⚠️ BŁĄD: Nie wszystkie osoby zostały wylosowane dokładnie raz!'}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
