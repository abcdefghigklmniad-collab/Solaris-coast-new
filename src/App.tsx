import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { GamePhase, HUDState } from './game/types';
import { RayGamesIntro } from './components/RayGamesIntro';
import { MainMenu } from './components/MainMenu';
import { LoadingScreen } from './components/LoadingScreen';
import { HUD } from './components/HUD';
import { MobileControls } from './components/MobileControls';
import { PhoneUI } from './components/PhoneUI';
import { MapModal } from './components/MapModal';
import { ShopModal } from './components/ShopModal';
import { PauseSettingsModal } from './components/PauseSettingsModal';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HUDState | null>(null);
  const [phase, setPhase] = useState<GamePhase>('intro');
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [shopId, setShopId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new GameEngine(
      host,
      (snapshot) => {
        setHud(snapshot);
        setPhase(snapshot.phase);
      },
      (id) => setShopId(id)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard shortcuts for HUD panels
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'playing' && phase !== 'paused') return;
      if (e.code === 'KeyP') {
        setPhoneOpen((o) => {
          const next = !o;
          if (engineRef.current) engineRef.current.characters.usingPhone = next;
          return next;
        });
        setMapOpen(false);
      } else if (e.code === 'KeyM') {
        setMapOpen((o) => !o);
        setPhoneOpen(false);
      } else if (e.code === 'Escape') {
        if (shopId) setShopId(null);
        else if (phoneOpen) {
          setPhoneOpen(false);
          if (engineRef.current) engineRef.current.characters.usingPhone = false;
        } else if (mapOpen) setMapOpen(false);
        else if (phase === 'playing') engineRef.current?.setPhase('paused');
        else if (phase === 'paused') engineRef.current?.setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, phoneOpen, mapOpen, shopId]);

  const handleIntroDone = useCallback(() => {
    engineRef.current?.setPhase('menu');
  }, []);

  const handleContinue = useCallback(() => {
    engineRef.current?.setPhase('loading');
  }, []);

  const handleNewGame = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  const handleLoadingReady = useCallback(() => {
    engineRef.current?.setPhase('playing');
  }, []);

  const engine = engineRef.current;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1118]">
      {/* Isolated WebGL canvas container (never torn down by React HUD state changes) */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {phase === 'intro' && <RayGamesIntro onDone={handleIntroDone} />}

      {phase === 'menu' && (
        <MainMenu
          hasSave={Boolean(engine?.saves.hasSave())}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {phase === 'loading' && <LoadingScreen onReady={handleLoadingReady} />}

      {phase === 'playing' && hud && engine && (
        <>
          <MobileControls
            hud={hud}
            touchControlsRef={{
              get current() {
                return engine.touchInput;
              },
              set current(val) {
                engine.touchInput = val;
              },
            }}
            showMode={engine.saveState.settings.showTouchControls}
            onRotateCamera={(dx, dy) => engine.rotateCamera(dx, dy)}
            onJump={() => engine.triggerJump()}
            onAttack={() => engine.triggerAttack()}
            onInteract={() => engine.triggerInteract()}
            onToggleHeadlights={() => engine.toggleHeadlights()}
            onToggleDoors={() => engine.toggleDoors()}
            onToggleHood={() => engine.toggleHood()}
            onCycleCamera={() => engine.cycleCameraMode()}
          />

          <HUD
            hud={hud}
            onOpenPhone={() => {
              setPhoneOpen(true);
              engine.characters.usingPhone = true;
              engine.audio.playUiClick();
            }}
            onOpenMap={() => {
              setMapOpen(true);
              engine.audio.playUiClick();
            }}
            onOpenPause={() => engine.setPhase('paused')}
            onAdvanceCall={() => {
              engine.phone.advanceCall();
              engine.audio.playUiClick();
            }}
            onEndCall={() => engine.phone.endCall()}
            onInteract={() => engine.triggerInteract()}
          />
        </>
      )}

      {phoneOpen && hud && engine && (
        <PhoneUI
          engine={engine}
          hud={hud}
          onClose={() => {
            setPhoneOpen(false);
            engine.characters.usingPhone = false;
          }}
          onOpenMap={() => setMapOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {mapOpen && hud && engine && (
        <MapModal
          hud={hud}
          onSetWaypoint={(x, z) => engine.setWaypoint(x, z)}
          onClearWaypoint={() => engine.clearWaypoint()}
          onFastTravel={(x, z, label) => engine.teleportTo(x, z, label)}
          onClose={() => setMapOpen(false)}
        />
      )}

      {shopId && hud && engine && (
        <ShopModal
          shopId={shopId}
          engine={engine}
          hud={hud}
          onClose={() => setShopId(null)}
        />
      )}

      {(phase === 'paused' || settingsOpen) && hud && engine && (
        <PauseSettingsModal
          engine={engine}
          hud={hud}
          mode={phase === 'paused' ? 'pause' : 'settings'}
          onResume={() => {
            setSettingsOpen(false);
            if (phase === 'paused') engine.setPhase('playing');
          }}
          onMainMenu={() => {
            setSettingsOpen(false);
            setPhoneOpen(false);
            setMapOpen(false);
            setShopId(null);
            engine.saveProgress();
            engine.setPhase('menu');
          }}
        />
      )}

    </div>
  );
}
