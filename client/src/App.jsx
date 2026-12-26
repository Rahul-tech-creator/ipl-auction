import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  socket,
  API_BASE,
  loadSession,
  saveSession,
  clearSessionRoom,
  loadAuthToken,
  saveAuthToken
} from './lib/socket';
import { playBidSound, playSoldSound, playUnsoldSound } from './lib/sounds';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { PlayersPage } from './pages/PlayersPage';
import { TeamsPage } from './pages/TeamsPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { LobbyPage } from './pages/LobbyPage';
import { AuctionRoomPage } from './pages/AuctionRoomPage';
import { ResultsPage } from './pages/ResultsPage';
import { GoatReveal } from './components/GoatReveal';
import { useVoiceChat } from './hooks/useVoiceChat';

export function App() {
  const initial = loadSession();
  const [clientId] = useState(initial.clientId);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [page, setPage] = useState('home');
  const [savedName, setSavedName] = useState(initial.name);
  const [roomState, setRoomState] = useState(null);
  const [savedResult, setSavedResult] = useState(null);
  const [error, setError] = useState('');
  const [bidError, setBidError] = useState('');
  const [bidFlashKey, setBidFlashKey] = useState(0);
  const [stampResult, setStampResult] = useState(null);
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundRef = useRef(true);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const voice = useVoiceChat({
    roomCode: roomState?.roomCode || '',
    clientId,
    initialPeers: roomState?.voicePeers || []
  });

  useEffect(() => {
    const token = loadAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    axios
      .get(`${API_BASE}/api/auth/me`, { withCredentials: true, headers })
      .then((res) => {
        if (res.data?.user) {
          setUser(res.data.user);
          setSavedName(res.data.user.displayName);
        }
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    const onSync = (state) => {
      setRoomState(state);
      setError('');
    };

    const onTimerTick = ({ timer }) => {
      setRoomState((prev) => (prev ? { ...prev, timer } : prev));
    };

    const onBidPlaced = (delta) => {
      if (!delta) return;
      if (delta.state) {
        setRoomState(delta.state);
      } else {
        setRoomState((prev) => {
          if (!prev) return prev;
          const entry = delta.bidHistoryEntry;
          const nextHistory = entry
            ? [entry, ...(prev.bidHistory || []).filter((b) => b.id !== entry.id)].slice(0, 5)
            : prev.bidHistory || [];
          return {
            ...prev,
            currentBid: delta.currentBid ?? prev.currentBid,
            nextMinBid: delta.nextMinBid ?? prev.nextMinBid,
            bidIncrement: delta.bidIncrement ?? prev.bidIncrement,
            highestBidderCode: delta.highestBidderTeam || delta.highestBidderCode || prev.highestBidderCode,
            highestBidderName: delta.highestBidderName || delta.highestBidder || prev.highestBidderName,
            timer: delta.timer ?? prev.timer,
            bidHistory: nextHistory
          };
        });
      }
      setBidError('');
      setBidFlashKey((k) => k + 1);
      playBidSound(soundRef.current);
    };

    const onRoomClosed = ({ message } = {}) => {
      voice.leaveVoice();
      clearSessionRoom();
      setRoomState(null);
      setStampResult(null);
      setBidError('');
      setSavedResult(null);
      setError(message || 'The host closed the room.');
      setPage('home');
    };

    const onNextPlayer = (state) => {
      setStampResult(null);
      setBidError('');
      setRoomState(state);
    };

    const onPlayerSold = ({ result, state }) => {
      setRoomState(state);
      setStampResult(result);
      playSoldSound(soundRef.current);
    };

    const onPlayerUnsold = ({ result, state }) => {
      setRoomState(state);
      setStampResult(result);
      playUnsoldSound(soundRef.current);
    };

    const onAuctionCompleted = (state) => {
      setStampResult(null);
      setRoomState(state);
    };

    const onSeasonSimulated = ({ seasonSimulation }) => {
      setRoomState((prev) => (prev ? { ...prev, seasonSimulation } : prev));
    };

    const onKicked = ({ reason }) => {
      voice.leaveVoice();
      clearSessionRoom();
      setRoomState(null);
      setStampResult(null);
      setError(reason || 'You were removed from the room by the host.');
      setPage('home');
    };

    const onChatMessage = (msg) => {
      setRoomState((prev) => {
        if (!prev) return prev;
        if (prev.chatLog?.some((m) => m.id === msg.id)) return prev;
        return { ...prev, chatLog: [...(prev.chatLog || []), msg] };
      });
    };

    const onReactionBurst = (burst) => {
      setFloatingReactions((prev) => [...prev, burst]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== burst.id));
      }, 1900);
    };

    const onConnect = () => {
      const session = loadSession();
      if (session.roomCode) {
        socket.emit('sync_state', { roomCode: session.roomCode, clientId }, (res) => {
          if (res?.ok && res.state) {
            setRoomState(res.state);
          } else {
            clearSessionRoom();
          }
        });
      }
    };

    socket.on('connect', onConnect);
    socket.on('sync_state', onSync);
    socket.on('timer_tick', onTimerTick);
    socket.on('bid_placed', onBidPlaced);
    socket.on('next_player', onNextPlayer);
    socket.on('player_sold', onPlayerSold);
    socket.on('player_unsold', onPlayerUnsold);
    socket.on('auction_completed', onAuctionCompleted);
    socket.on('season_simulated', onSeasonSimulated);
    socket.on('kicked', onKicked);
    socket.on('room_closed', onRoomClosed);
    socket.on('chat_message', onChatMessage);
    socket.on('reaction_burst', onReactionBurst);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('sync_state', onSync);
      socket.off('timer_tick', onTimerTick);
      socket.off('bid_placed', onBidPlaced);
      socket.off('next_player', onNextPlayer);
      socket.off('player_sold', onPlayerSold);
      socket.off('player_unsold', onPlayerUnsold);
      socket.off('auction_completed', onAuctionCompleted);
      socket.off('season_simulated', onSeasonSimulated);
      socket.off('kicked', onKicked);
      socket.off('room_closed', onRoomClosed);
      socket.off('chat_message', onChatMessage);
      socket.off('reaction_burst', onReactionBurst);
    };
  }, [clientId]);

  const handleAuthSuccess = (authedUser) => {
    setUser(authedUser);
    setSavedName(authedUser.displayName);
    setPage('home');
    setError('');
  };

  const handleLogout = async () => {
    try {
      await axios.post(`${API_BASE}/api/auth/logout`, {}, { withCredentials: true });
    } catch {}
    saveAuthToken('');
    setUser(null);
    setPage('home');
  };

  const handleCreateRoom = (name) =>
    new Promise((resolve) => {
      setError('');
      setSavedName(name);
      socket.emit('create_room', { name, clientId }, (res) => {
        if (res?.ok) {
          saveSession(res.roomCode, name);
          setSavedResult(null);
          setRoomState(res.state);
        } else {
          setError(res?.error || 'Could not create room');
        }
        resolve();
      });
    });

  const handleJoinRoom = (roomCode, name) =>
    new Promise((resolve) => {
      setError('');
      setSavedName(name);
      socket.emit('join_room', { roomCode, name, clientId }, (res) => {
        if (res?.ok) {
          saveSession(res.roomCode, name);
          setSavedResult(null);
          setRoomState(res.state);
        } else {
          setError(res?.error || 'Could not join room');
        }
        resolve();
      });
    });

  const handleSelectTeam = (teamCode) => {
    setError('');
    socket.emit('select_team', { roomCode: roomState.roomCode, teamCode, clientId }, (res) => {
      if (!res?.ok) setError(res?.error || 'Could not lock team');
    });
  };

  const handleKickPlayer = (targetClientId) => {
    socket.emit(
      'kick_player',
      { roomCode: roomState.roomCode, targetClientId, clientId },
      (res) => {
        if (!res?.ok) setError(res?.error || 'Could not kick player');
      }
    );
  };

  const handleStartAuction = () => {
    setError('');
    socket.emit('start_auction', { roomCode: roomState.roomCode, clientId }, (res) => {
      if (!res?.ok) setError(res?.error || 'Could not start auction');
    });
  };

  const handlePlaceBid = (amount) => {
    setBidError('');
    socket.emit('place_bid', { roomCode: roomState.roomCode, amount, clientId }, (res) => {
      if (!res?.ok) setBidError(res?.error || 'Bid rejected');
    });
  };

  const handleSkipTimer = () => {
    socket.emit('skip_timer', { roomCode: roomState.roomCode, clientId });
  };

  const handlePauseTimer = () => {
    socket.emit('pause_timer', { roomCode: roomState.roomCode, clientId });
  };

  const handleResumeTimer = () => {
    socket.emit('resume_timer', { roomCode: roomState.roomCode, clientId });
  };

  const handleSkipPlayer = () => {
    socket.emit('skip_player', { roomCode: roomState.roomCode, clientId });
  };

  const handleStartAcceleratedRound = () => {
    socket.emit('start_accelerated_round', { roomCode: roomState.roomCode, clientId });
  };

  const handleFinalizeAuction = () => {
    socket.emit('finalize_auction', { roomCode: roomState.roomCode, clientId });
  };

  const handleSimulateSeason = () => {
    socket.emit('simulate_season', { roomCode: roomState.roomCode, clientId });
  };

  const handleSendChat = (text) => {
    socket.emit('send_chat', { roomCode: roomState.roomCode, text, clientId });
  };

  const handleSendReaction = (reaction) => {
    socket.emit('send_reaction', { roomCode: roomState.roomCode, reaction, clientId });
  };

  const handleCloseRoom = () => {
    if (!roomState?.roomCode) return;
    socket.emit('close_room', { roomCode: roomState.roomCode, clientId }, (res) => {
      if (!res?.ok) setError(res?.error || 'Could not close room');
    });
  };

  const handleLeave = () => {
    voice.leaveVoice();
    clearSessionRoom();
    setRoomState(null);
    setSavedResult(null);
    setError('');
    setBidError('');
    setStampResult(null);
    setPage('home');
  };

  const handleViewSavedRoom = async (roomCode) => {
    try {
      const res = await axios.get(`${API_BASE}/api/rooms/${roomCode}`);
      setSavedResult(res.data);
    } catch {
      setError('Could not load saved auction');
    }
  };

  if (savedResult) {
    return (
      <>
        <Navbar activePage="history" onNavigate={(p) => { setSavedResult(null); setPage(p); }} user={user} />
        <ResultsPage state={savedResult} clientId={clientId} onBackHome={() => setSavedResult(null)} />
      </>
    );
  }

  if (roomState) {
    if (roomState.status === 'LOBBY') {
      return (
        <LobbyPage
          state={roomState}
          clientId={clientId}
          voice={voice}
          onSelectTeam={handleSelectTeam}
          onKickPlayer={handleKickPlayer}
          onStartAuction={handleStartAuction}
          onSendChat={handleSendChat}
          onSendReaction={handleSendReaction}
          onCloseRoom={handleCloseRoom}
          onLeave={handleLeave}
          error={error}
        />
      );
    }

    if (roomState.status === 'REVEAL') {
      return <GoatReveal teams={roomState.teams || []} />;
    }

    if (roomState.status === 'COMPLETED') {
      return (
        <ResultsPage
          state={roomState}
          clientId={clientId}
          onSimulateSeason={handleSimulateSeason}
          onCloseRoom={handleCloseRoom}
          onBackHome={handleLeave}
        />
      );
    }

    return (
      <AuctionRoomPage
        state={roomState}
        clientId={clientId}
        voice={voice}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        bidFlashKey={bidFlashKey}
        floatingReactions={floatingReactions}
        stampResult={stampResult}
        bidError={bidError}
        onPlaceBid={handlePlaceBid}
        onSkipTimer={handleSkipTimer}
        onPauseTimer={handlePauseTimer}
        onResumeTimer={handleResumeTimer}
        onSkipPlayer={handleSkipPlayer}
        onKickPlayer={handleKickPlayer}
        onStartAcceleratedRound={handleStartAcceleratedRound}
        onFinalizeAuction={handleFinalizeAuction}
        onCloseRoom={handleCloseRoom}
        onSendChat={handleSendChat}
        onSendReaction={handleSendReaction}
      />
    );
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-zinc-400 text-sm">
        Loading IPL Auction Arena...
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar activePage={page} onNavigate={setPage} user={user} />
      {page === 'auth' && <AuthPage onAuthSuccess={handleAuthSuccess} />}
      {page === 'players' && <PlayersPage />}
      {page === 'teams' && <TeamsPage />}
      {page === 'history' && <HistoryPage onViewSavedRoom={handleViewSavedRoom} />}
      {page === 'profile' && user && (
        <ProfilePage
          user={user}
          onUserUpdated={(u) => {
            setUser(u);
            setSavedName(u.displayName);
          }}
          onLogout={handleLogout}
        />
      )}
      {(page === 'home' || (page === 'profile' && !user)) && (
        <HomePage
          initialName={user?.displayName || savedName}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onViewSavedRoom={handleViewSavedRoom}
          error={error}
        />
      )}
    </div>
  );
}

export default App;
