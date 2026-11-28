import React, { useState, useEffect } from 'react';
import { auth, db, setupMessage } from '@/lib/firebase';
import { doc, getDocFromServer } from 'firebase/firestore';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import Dashboard from './Dashboard';

const AdminPage: React.FC = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [id, setId] = useState('');
    const [pwd, setPwd] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!auth || !db) return;
        let active = true;
        const unsubscribe = onAuthStateChanged(auth, async user => {
            setIsAuthenticated(false);
            if (!user || user.isAnonymous) return;
            try {
                const role = await getDocFromServer(doc(db, 'access', 'admin'));
                if (active && auth.currentUser === user) setIsAuthenticated(role.exists() && role.data().uid === user.uid);
            } catch {
                if (active && auth.currentUser === user) setError('관리 권한을 확인할 수 없습니다.');
            }
        });
        return () => { active = false; unsubscribe(); };
    }, []);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auth) return;
        setLoading(true);
        setError('');

        try {
            await signInWithEmailAndPassword(auth, id.trim(), pwd);
            setPwd('');
        } catch (err) {
            setError('로그인 중 오류가 발생했습니다.');
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        setIsAuthenticated(false);
        await signOut(auth);
    };

    if (isAuthenticated) {
        return <Dashboard onLogout={handleLogout} />;
    }

    return (
        <div className="fixed inset-0 z-50 overflow-auto bg-[#1a1a1a] flex items-center justify-center p-4 font-mono text-white">
            <div className="w-full max-w-md">
                <h1 className="text-4xl text-center mb-12 font-script">관리자 페이지</h1>

                <form onSubmit={handleLogin} className="space-y-6">
                    <div>
                        <label className="block text-xl mb-2">이메일</label>
                        <input
                            type="email"
                            value={id}
                            onChange={(e) => setId(e.target.value)}
                            className="w-full bg-transparent border-2 border-white p-3 text-lg outline-none focus:border-yellow-400 transition-colors rounded-none"
                            placeholder="관리자 이메일을 입력하세요"
                        />
                    </div>

                    <div>
                        <label className="block text-xl mb-2">PW</label>
                        <input
                            type="password"
                            value={pwd}
                            onChange={(e) => setPwd(e.target.value)}
                            className="w-full bg-transparent border-2 border-white p-3 text-lg outline-none focus:border-yellow-400 transition-colors rounded-none"
                            placeholder="비밀번호를 입력하세요"
                        />
                    </div>

                    {error && (
                        <p className="text-red-400 text-center">{error}</p>
                    )}

                    <button
                        type="submit"
                        disabled={loading || !auth}
                        className="w-full border-2 border-white py-4 text-xl hover:bg-white hover:text-black transition-all mt-8 rounded-none"
                    >
                        {!auth ? setupMessage : loading ? '확인 중...' : '로그인'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default AdminPage;
