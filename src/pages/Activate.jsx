import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@core/components/ui/alert";
import { ShieldAlert, ShieldCheck, KeyRound, Loader2, Link2, RefreshCw, ServerOff } from "lucide-react";

const Activate = () => {
    const [licenseKey, setLicenseKey] = useState('');
    const [status, setStatus] = useState('idle'); // idle, checking, success, error
    const [errorMessage, setErrorMessage] = useState('');
    const [hwid, setHwid] = useState('');
    const [backendReady, setBackendReady] = useState(null); // null=checking, true/false
    const [restartingBackend, setRestartingBackend] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    // Check backend health on mount
    useEffect(() => {
        const checkBackend = async () => {
            try {
                const result = await window.electronAPI?.backend?.health?.();
                setBackendReady(result?.ready ?? false);
            } catch (err) {
                console.error('[Activate] Backend health check failed:', err);
                setBackendReady(false);
            }
        };
        checkBackend();
    }, []);

    // Handle backend restart
    const handleRestartBackend = async () => {
        setRestartingBackend(true);
        setErrorMessage('');
        try {
            const result = await window.electronAPI?.backend?.restart?.();
            console.log('[Activate] Backend restart result:', result);
            if (result?.success) {
                setBackendReady(true);
            } else {
                setBackendReady(false);
                setErrorMessage('Failed to restart Steam service. Please restart the application.');
            }
        } catch (err) {
            console.error('[Activate] Backend restart error:', err);
            setBackendReady(false);
            setErrorMessage('Backend restart failed: ' + err.message);
        } finally {
            setRestartingBackend(false);
        }
    };

    useEffect(() => {
        const checkUrlParams = async () => {
            // Support both standard and hash-based search params
            const search = location.search || (location.hash.includes('?') ? '?' + location.hash.split('?')[1] : '');
            const params = new URLSearchParams(search);
            const steamId = params.get('steam_id');
            const error = params.get('error');

            if (error === 'auth_failed') {
                console.error('[Activate] Steam auth failed parameter detected');
                setStatus('error');
                setErrorMessage('Steam authentication failed.');
                return;
            }

            if (steamId) {
                console.log('[Activate] Steam ID detected in URL:', steamId);
                setStatus('checking');
                try {
                    const result = await window.electron.invoke('license:steam-auth', steamId);
                    if (result.success) {
                        console.log('[Activate] Steam activation successful');
                        setStatus('success');
                        setTimeout(() => navigate('/Dashboard'), 1500);
                    } else {
                        console.warn('[Activate] Steam activation rejected:', result.error);
                        setStatus('error');
                        setErrorMessage(result.error || 'Steam ID not authorized.');
                    }
                } catch (err) {
                    console.error('[Activate] Steam activation IPC error:', err);
                    setStatus('error');
                    setErrorMessage('Steam activation failed (IPC Error).');
                }
            }
        };
        checkUrlParams();
    }, [location.search, location.hash, navigate]);

    useEffect(() => {
        const fetchHwid = async () => {
            console.log('[Activate] Initializing hardware verification...');
            try {
                const res = await window.electron.invoke('license:verify');
                console.log('[Activate] License status:', res.valid ? 'VALID' : 'INVALID');
                setHwid(res.hwid || 'Unknown Machine');
                if (res.valid && !location.search.includes('steam_id')) {
                    navigate('/Dashboard');
                }
            } catch (err) {
                console.error('[Activate] Failed to fetch HWID/Status:', err);
            }
        };
        fetchHwid();

        // Listen for Steam auth events from popup
        const handleSteamSuccess = async (event, data) => {
            console.log('[Activate] Steam auth success from popup:', data.steamId);
            setStatus('checking');
            try {
                const result = await window.electron.invoke('license:steam-auth', data.steamId);
                if (result.success) {
                    setStatus('success');
                    setTimeout(() => navigate('/Dashboard'), 1500);
                } else {
                    setStatus('error');
                    setErrorMessage(result.error || 'Steam ID not authorized.');
                }
            } catch (err) {
                console.error('[Activate] Steam activation error:', err);
                setStatus('error');
                setErrorMessage('Steam activation failed.');
            }
        };

        const handleSteamError = (event, data) => {
            console.error('[Activate] Steam auth error from popup:', data);
            setStatus('error');
            // Handle BACKEND_NOT_READY error specifically
            if (data.error === 'BACKEND_NOT_READY') {
                setBackendReady(false);
                setErrorMessage(data.message || 'Steam login server is not running. Please restart the Steam service.');
            } else {
                setErrorMessage(data.error || data.message || 'Steam authentication failed.');
            }
        };

        // Add listeners
        window.electron.on('steam:auth-success', handleSteamSuccess);
        window.electron.on('steam:auth-error', handleSteamError);

        // Cleanup
        return () => {
            window.electron.removeListener('steam:auth-success', handleSteamSuccess);
            window.electron.removeListener('steam:auth-error', handleSteamError);
        };
    }, [navigate, location.search]);

    const handleActivate = async () => {
        if (!licenseKey.trim()) return;

        setStatus('checking');
        setErrorMessage('');

        try {
            const result = await window.electron.invoke('license:save', licenseKey.trim());
            if (result.success) {
                setStatus('success');
                setTimeout(() => {
                    navigate('/Dashboard');
                }, 1500);
            } else {
                setStatus('error');
                setErrorMessage(result.error || 'Invalid license key.');
            }
        } catch (err) {
            setStatus('error');
            setErrorMessage('Connection to license service failed.');
        }
    };

    const handleSteamLogin = async () => {
        // Check backend health before attempting
        if (!backendReady) {
            setStatus('error');
            setErrorMessage('Steam service is not running. Please click "Restart Steam Service" first.');
            return;
        }
        try {
            await window.electron.invoke('steam:auth-popup');
        } catch (err) {
            console.error('[Activate] Failed to open Steam auth popup:', err);
            setStatus('error');
            setErrorMessage('Failed to open Steam login window.');
        }
    };

    return (
        <div className="flex items-center justify-center min-vh-100 bg-slate-950 p-6">
            <Card className="w-full max-w-md bg-slate-900 border-slate-800 text-slate-100 shadow-2xl">
                <CardHeader className="space-y-1">
                    <div className="flex items-center justify-center mb-4">
                        <div className="p-3 bg-red-500/10 rounded-full">
                            <ShieldAlert className="w-8 h-8 text-red-500" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl font-bold text-center">Activation Required</CardTitle>
                    <CardDescription className="text-center text-slate-400">
                        This software is protected by BlackNet.System. Please enter your unique license key to activate DDRE.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="license-key">License Key</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                            <Input
                                id="license-key"
                                placeholder="DDRE-XXXX-XXXX-XXXX"
                                className="pl-10 bg-slate-800 border-slate-700 focus:border-red-500"
                                value={licenseKey}
                                onChange={(e) => setLicenseKey(e.target.value)}
                                disabled={status === 'checking' || status === 'success'}
                            />
                        </div>
                    </div>

                    {status === 'error' && (
                        <Alert variant="destructive" className="bg-red-500/10 border-red-500/50 text-red-400">
                            <ShieldAlert className="h-4 w-4" />
                            <AlertTitle>Activation Failed</AlertTitle>
                            <AlertDescription>{errorMessage}</AlertDescription>
                        </Alert>
                    )}

                    {status === 'success' && (
                        <Alert className="bg-emerald-500/10 border-emerald-500/50 text-emerald-400">
                            <ShieldCheck className="h-4 w-4" />
                            <AlertTitle>Success</AlertTitle>
                            <AlertDescription>Hardware binding complete. Launching...</AlertDescription>
                        </Alert>
                    )}

                    <div className="pt-2">
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mb-1">Hardware ID</p>
                        <code className="text-[11px] block p-2 bg-slate-950 rounded border border-slate-800 break-all text-slate-400">
                            {hwid}
                        </code>
                    </div>
                </CardContent>
                <CardFooter className="flex-col space-y-3">
                    <Button 
                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-6"
                        onClick={handleActivate}
                        disabled={status === 'checking' || status === 'success' || !licenseKey}
                    >
                        {status === 'checking' ? (
                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Binding Hardware...</>
                        ) : (
                            'Activate License'
                        )}
                    </Button>

                    <div className="relative w-full py-2">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-800" /></div>
                        <div className="relative flex justify-center text-xs uppercase"><span className="bg-slate-900 px-2 text-slate-500">Or trusted testers only</span></div>
                    </div>

                    {/* Backend Status Warning & Restart */}
                    {backendReady === false && (
                        <Alert className="bg-amber-500/10 border-amber-500/50 text-amber-400">
                            <ServerOff className="h-4 w-4" />
                            <AlertTitle>Steam Service Offline</AlertTitle>
                            <AlertDescription>
                                The Steam login service is not running. Click below to restart it, then try to login again.
                            </AlertDescription>
                            <Button 
                                variant="outline"
                                size="sm"
                                className="mt-3 w-full border-amber-500/50 hover:bg-amber-500/20 text-amber-400"
                                onClick={handleRestartBackend}
                                disabled={restartingBackend}
                            >
                                {restartingBackend ? (
                                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Restarting...</>
                                ) : (
                                    <><RefreshCw className="mr-2 h-4 w-4" /> Restart Steam Service</>
                                )}
                            </Button>
                        </Alert>
                    )}

                    <Button 
                        variant="outline"
                        className="w-full border-slate-700 hover:bg-slate-800 text-slate-300 py-6"
                        onClick={handleSteamLogin}
                        disabled={status === 'checking' || status === 'success' || backendReady === false}
                    >
                        <Link2 className="mr-2 h-4 w-4" />
                        Activate with Steam
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
};

export default Activate;
