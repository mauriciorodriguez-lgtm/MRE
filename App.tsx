
import React, { useState, useEffect, useRef } from 'react';
import { UserInfo, ProductInfo, AnalysisResult, TariffSuggestion } from './types';
import { analyzeProductQualityRequirements, suggestTariffCode, registerUserLead } from './services/geminiService';
import { StepIndicator } from './components/StepIndicator';

const UpcontrolIsotype = ({ size = 24, color = "#A81B1B" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M 78.3 21.7 A 40 40 0 1 0 50 90 A 40 40 0 0 0 50 10" stroke={color} strokeWidth="14" fill="none"/>
    <path d="M 67 33 A 24 24 0 1 0 50 74 A 24 24 0 0 0 50 26" stroke={color} strokeWidth="11" fill="none"/>
    <path d="M 57.1 42.9 A 10 10 0 1 0 50 60 A 10 10 0 0 0 50 40" stroke={color} strokeWidth="9" fill="none"/>
    <circle cx="50" cy="50" r="5" fill={color} />
  </svg>
);

const UpcontrolLogo = ({ textColor = "text-black", iconColor = "#A81B1B", sizeClass = "text-2xl", className = "" }: { textColor?: string; iconColor?: string; sizeClass?: string; className?: string }) => (
  <div className={`inline-flex items-center antialiased whitespace-nowrap leading-none ${sizeClass} ${className}`} style={{ letterSpacing: '-0.05em' }}>
    <span className={`font-black ${textColor}`} style={{ fontFamily: 'Arial, sans-serif' }}>Upcontr</span>
    <div className="mx-[0.05em] flex items-center justify-center translate-y-[0.05em]">
      <UpcontrolIsotype size={sizeClass.includes('text-4xl') ? 48 : sizeClass.includes('text-2xl') ? 32 : 24} color={iconColor} />
    </div>
    <span className={`font-black ${textColor}`} style={{ fontFamily: 'Arial, sans-serif' }}>l</span>
  </div>
);

const App: React.FC = () => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<TariffSuggestion[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  
  const [userInfo, setUserInfo] = useState<UserInfo>({ firstName: '', lastName: '', email: '', phone: '' });
  const [countryCode, setCountryCode] = useState('+593');
  const [phoneBody, setPhoneBody] = useState('');
  
  const [productInfo, setProductInfo] = useState<ProductInfo>({ 
    name: '', tariffCode: '', operationType: 'import', destinationCountry: ''
  });
  
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const WHATSAPP_LINK = "https://wa.me/593997648189";
  const CALENDAR_LINK = "https://calendar.app.google/dehEYWtqPdMJRPMi8";
  const LINKEDIN_MAURICIO = "https://www.linkedin.com/in/maurodrigueze/";

  useEffect(() => {
    const savedUser = localStorage.getItem('upcontrol_user_info');
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUserInfo(parsed);
      if (parsed.phone && parsed.phone.startsWith('+593')) {
        setPhoneBody(parsed.phone.replace('+593', ''));
      }
    }
  }, []);

  useEffect(() => {
    setUserInfo(prev => ({ ...prev, phone: `${countryCode}${phoneBody.trim()}` }));
  }, [countryCode, phoneBody]);

  const validateStep1 = () => {
    const fn = userInfo.firstName.trim();
    const ln = userInfo.lastName.trim();
    const em = userInfo.email.trim();
    const ph = phoneBody.trim();

    if (!fn || !ln || !em || !ph) {
      return "Todos los campos son obligatorios.";
    }

    if (fn.length < 2 || ln.length < 2) {
      return "El nombre y apellido deben tener al menos 2 caracteres.";
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(em)) {
      return "Por favor ingresa un correo electrónico válido.";
    }

    const phoneRegex = /^[0-9]{7,15}$/;
    if (!phoneRegex.test(ph)) {
      return "El número de teléfono debe contener solo dígitos y tener una longitud válida.";
    }

    return null;
  };

  const handleNextStep = async () => {
    if (step === 1) {
      const validationError = validateStep1();
      if (validationError) {
        setError(validationError);
        return;
      }
      
      setError(null);
      setLoading(true);
      const cleanedUser = {
        ...userInfo,
        firstName: userInfo.firstName.trim(),
        lastName: userInfo.lastName.trim(),
        email: userInfo.email.trim().toLowerCase()
      };
      
      await registerUserLead(cleanedUser);
      localStorage.setItem('upcontrol_user_info', JSON.stringify(cleanedUser));
      setLoading(false);
      setStep(2);
    } else if (step === 2) {
      if (!productInfo.name.trim() || !productInfo.tariffCode.trim()) {
        setError("Especifique el producto y su partida arancelaria.");
        return;
      }
      if (productInfo.operationType === 'export' && !productInfo.destinationCountry?.trim()) {
        setError("Por favor indique el país de destino para exportación.");
        return;
      }
      startAnalysis();
    }
  };

  const handleSuggestTariff = async () => {
    if (!productInfo.name.trim()) {
      setError("Escriba el nombre del producto primero.");
      return;
    }
    setError(null);
    setSuggesting(true);
    try {
      const suggested = await suggestTariffCode(productInfo.name);
      setSuggestions(suggested);
    } catch {
      setError("Error al obtener sugerencias de partida.");
    } finally {
      setSuggesting(false);
    }
  };

  const startAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      await registerUserLead(userInfo, productInfo);
      const data = await analyzeProductQualityRequirements(userInfo, productInfo);
      setResult(data);
      setStep(3);
    } catch (err) {
      setError("Ocurrió un error en el análisis técnico. Reintente en unos momentos.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    
    const opt = {
      margin: 0,
      filename: `Reporte_Upcontrol_${productInfo.name.replace(/\s+/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 1.0 },
      html2canvas: { 
        scale: 3, 
        useCORS: true, 
        letterRendering: true,
        width: 794,
        height: 1122,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794,
        backgroundColor: '#FFFFFF'
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true }
    };
    
    setLoading(true);
    try {
      // @ts-ignore
      await window.html2pdf().from(reportRef.current).set(opt).save();
    } catch (err) {
      console.error("PDF download error:", err);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center">
      <nav className="bg-white/90 backdrop-blur-md border-b h-16 sticky top-0 z-50 shadow-sm w-full">
        <div className="max-w-6xl mx-auto px-4 h-full flex items-center justify-between">
          <UpcontrolLogo sizeClass="text-xl sm:text-2xl" />
          <div className="flex gap-2">
            <a href={CALENDAR_LINK} target="_blank" className="hidden sm:flex bg-slate-900 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-black transition-all items-center gap-2">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2-2v12a2 2 0 002 2z" /></svg>
              Agendar Cita
            </a>
            <a href={WHATSAPP_LINK} target="_blank" className="bg-[#991B1B] text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-black transition-all flex items-center gap-2">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.038 3.284l-.669 2.45 2.505-.654c.945.594 1.877.951 2.9.951 3.18 0 5.766-2.586 5.767-5.766 0-3.18-2.586-5.766-5.767-5.766zm3.39 8.026c-.146.412-.852.82-1.176.871-.285.045-.607.063-1.028-.063-.235-.071-.476-.146-1.15-.439-1.336-.583-2.193-1.92-2.26-2.01-.066-.09-1.134-1.509-1.134-2.879 0-1.371.716-2.045.971-2.319.255-.274.558-.342.744-.342h.532c.162 0 .381-.061.597.46.216.521.739 1.801.803 1.931.065.13.107.28.021.445-.086.166-.131.27-.26.42-.129.15-.271.335-.387.45-.129.129-.264.269-.114.528.15.259.664 1.096 1.424 1.771.977.868 1.8 1.139 2.059 1.268.259.129.412.107.565-.066.153-.173.654-.761.829-1.02.176-.259.351-.216.593-.129.243.086 1.542.727 1.807.859.264.131.44.197.505.309.065.112.065.654-.081 1.066z"/></svg>
              WhatsApp
            </a>
          </div>
        </div>
      </nav>

      <main className="w-full max-w-4xl px-4 py-8 flex flex-col items-center">
        {error && (
          <div className="w-full bg-red-50 border-l-4 border-red-500 p-4 mb-6 text-red-700 text-sm font-bold flex items-center gap-3 animate-in fade-in slide-in-from-top-4">
            <svg className="w-5 h-5 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            {error}
          </div>
        )}
        <StepIndicator currentStep={step} />

        {loading ? (
          <div className="bg-white w-full p-20 rounded-[2.5rem] shadow-2xl text-center flex flex-col items-center border">
            <div className="animate-spin mb-8"><UpcontrolIsotype size={70} color="#991B1B" /></div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">Procesando Solicitud...</h2>
            <p className="text-sm text-slate-400 mt-3 italic text-center">Espere un momento mientras el sistema gestiona sus datos técnicos.</p>
          </div>
        ) : (
          <div className="w-full">
            {step === 1 && (
              <div className="bg-white p-6 sm:p-10 rounded-[2.5rem] shadow-2xl border flex flex-col items-center">
                <div className="mb-10 w-full text-center">
                  <UpcontrolLogo textColor="text-black" sizeClass="text-4xl" className="mb-8" />
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-6 uppercase tracking-tight">
                    <span className="text-[#991B1B]">Inteligencia</span> de Requisitos de Calidad
                  </h2>
                  <p className="text-base font-medium text-slate-500 leading-relaxed max-w-2xl mx-auto text-center bg-slate-50 p-6 rounded-3xl border border-slate-100 shadow-sm">
                    Hola, bienvenido, soy <a href={LINKEDIN_MAURICIO} target="_blank" className="text-[#991B1B] font-bold hover:underline">Mauricio Rodríguez Estrada</a> de Upcontrol, te presentamos nuestra herramienta gratuita de <strong>REQUISITOS de INFRAESTRUCTURA DE LA CALIDAD</strong> para producción nacional, importación y exportación. Estamos para apoyarte en tus objetivos y resultados esperados.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Nombre</label>
                    <input 
                      className="w-full bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B] transition-all" 
                      placeholder="Nombre" 
                      value={userInfo.firstName} 
                      onChange={e => {setError(null); setUserInfo({...userInfo, firstName: e.target.value})}} 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Apellido</label>
                    <input 
                      className="w-full bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B] transition-all" 
                      placeholder="Apellido" 
                      value={userInfo.lastName} 
                      onChange={e => {setError(null); setUserInfo({...userInfo, lastName: e.target.value})}} 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Email Corporativo</label>
                    <input 
                      className="w-full bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B] transition-all" 
                      placeholder="ejemplo@empresa.com" 
                      type="email"
                      value={userInfo.email} 
                      onChange={e => {setError(null); setUserInfo({...userInfo, email: e.target.value})}} 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Celular</label>
                    <div className="flex gap-2">
                      <select 
                        className="bg-slate-50 border rounded-2xl px-3 font-bold text-xs outline-none focus:ring-2 focus:ring-[#991B1B]" 
                        value={countryCode} 
                        onChange={e => setCountryCode(e.target.value)}
                      >
                        <option value="+593">+593</option>
                      </select>
                      <input 
                        className="flex-1 bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B] transition-all" 
                        placeholder="0999999999" 
                        type="tel"
                        value={phoneBody} 
                        onChange={e => {
                          const val = e.target.value.replace(/\D/g, '');
                          setError(null); 
                          setPhoneBody(val);
                        }} 
                      />
                    </div>
                  </div>
                </div>
                <button onClick={handleNextStep} className="w-full max-w-2xl mt-10 bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-[#991B1B] transition-all shadow-xl active:scale-[0.98]">Continuar</button>
              </div>
            )}

            {step === 2 && (
              <div className="bg-white p-6 sm:p-10 rounded-[2.5rem] shadow-2xl border">
                <h2 className="text-xl font-black uppercase mb-8 text-center text-slate-900 tracking-tight">Información del Producto</h2>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Nombre del Producto</label>
                    <input className="w-full bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B]" placeholder="Ej: Café Tostado, Válvula de Gas..." value={productInfo.name} onChange={e => {setError(null); setProductInfo({...productInfo, name: e.target.value})}} />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center px-2">
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Partida Arancelaria</label>
                      <button onClick={handleSuggestTariff} disabled={suggesting} className="text-[10px] font-black text-[#991B1B] uppercase hover:underline">{suggesting ? "Consultando..." : "Sugerir Partida"}</button>
                    </div>
                    <input className="w-full bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B]" placeholder="10 dígitos" value={productInfo.tariffCode} onChange={e => {setError(null); setProductInfo({...productInfo, tariffCode: e.target.value})}} />
                    {suggestions.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 mt-4 animate-in fade-in slide-in-from-top-2">
                        {suggestions.map((s, idx) => (
                          <button key={idx} onClick={() => {setProductInfo({...productInfo, tariffCode: s.code}); setSuggestions([])}} className="text-left p-4 bg-slate-50 border rounded-2xl hover:border-[#991B1B] font-bold">
                            <span className="text-[#991B1B] block text-xs">{s.code}</span>
                            <span className="text-[10px] text-slate-500">{s.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Tipo de Operación</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {(['production', 'import', 'export'] as const).map(t => (
                        <button key={t} onClick={() => setProductInfo({...productInfo, operationType: t})} className={`py-5 px-2 rounded-2xl font-black text-[10px] uppercase border-2 transition-all ${productInfo.operationType === t ? 'bg-[#991B1B] text-white border-[#991B1B]' : 'bg-white text-slate-400'}`}>
                          {t === 'production' ? 'Producción Consumo Nacional' : t === 'import' ? 'Importación' : 'Exportación'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {productInfo.operationType === 'export' && (
                    <div className="space-y-2 animate-in fade-in">
                      <label className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">País de Destino</label>
                      <input className="w-full bg-slate-50 border rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-[#991B1B]" placeholder="Ej: Estados Unidos, España, Colombia..." value={productInfo.destinationCountry} onChange={e => setProductInfo({...productInfo, destinationCountry: e.target.value})} />
                    </div>
                  )}
                </div>
                <button onClick={handleNextStep} className="w-full mt-12 bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-[#991B1B] transition-all shadow-xl">Generar Informe Técnico</button>
              </div>
            )}

            {step === 3 && result && (
              <div className="flex flex-col items-center gap-6 w-full">
                <div className="w-full overflow-x-auto bg-slate-200 py-10 px-4 flex justify-center items-center rounded-[2.5rem] shadow-inner">
                  <div 
                    ref={reportRef} 
                    style={{ 
                      width: '794px', 
                      height: '1122px', 
                      padding: '50px 65px', 
                      margin: '0 auto', 
                      backgroundColor: 'white',
                      boxSizing: 'border-box',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      position: 'relative'
                    }}
                    className="text-black font-sans shadow-2xl shrink-0"
                  >
                    <div className="flex justify-between items-start mb-6 border-b-2 border-slate-900 pb-5">
                      <div className="max-w-[75%]">
                        <UpcontrolLogo sizeClass="text-2xl" className="mb-1" />
                        <h1 className="text-[17px] font-black uppercase text-slate-900 tracking-tight leading-tight mt-2">
                          INFORME DE REQUISITOS DE INFRAESTRUCTURA DE LA CALIDAD
                        </h1>
                        <div className="mt-3 flex gap-3 text-[8px] font-black text-slate-400 uppercase tracking-widest">
                          <span>Ref: UP-STRAT-{Math.floor(Math.random()*10000)}</span>
                          <span>|</span>
                          <span>Fecha: {new Date().toLocaleDateString('es-EC')}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="inline-block px-3 py-2 bg-slate-900 text-white text-[9px] font-black uppercase tracking-tight rounded-sm">
                          GUIA TÉCNICA
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-6 mb-8">
                      <div className="col-span-2 space-y-4">
                          <div className="border-l-4 border-[#991B1B] pl-4 py-1">
                            <p className="text-[7px] font-black text-[#991B1B] uppercase tracking-widest mb-1 leading-none">Solicitante del Análisis</p>
                            <p className="text-[13px] font-black text-slate-900 uppercase leading-none">{userInfo.firstName} {userInfo.lastName}</p>
                            <p className="text-[9px] font-medium text-slate-500 mt-1 truncate max-w-[300px]">{userInfo.email} | {userInfo.phone}</p>
                          </div>
                          <div className="border-l-4 border-slate-300 pl-4 py-1">
                            <p className="text-[7px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Ítem Auditado</p>
                            <p className="text-[11px] font-bold text-slate-900 leading-tight">{productInfo.name}</p>
                          </div>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-sm border border-slate-100 flex flex-col justify-center space-y-4 shadow-inner">
                          <div>
                            <p className="text-[6px] font-black text-slate-400 uppercase mb-1 leading-none">Partida Arancelaria</p>
                            <p className="text-[10px] font-black text-slate-900 tracking-wider leading-none">{productInfo.tariffCode}</p>
                          </div>
                          <div>
                            <p className="text-[6px] font-black text-slate-400 uppercase mb-1 leading-none">Régimen Operativo</p>
                            <p className="text-[8px] font-black text-[#991B1B] uppercase leading-tight">
                              {productInfo.operationType === 'production' ? 'Producción Nacional' : productInfo.operationType === 'import' ? 'Importación' : 'Exportación'} <br/>
                              {productInfo.destinationCountry && <span className="text-slate-400 text-[7px] italic font-medium">{productInfo.destinationCountry}</span>}
                            </p>
                          </div>
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col gap-8">
                      <section>
                        <h2 className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.1em] text-slate-900 mb-4">
                          <span className="w-8 h-[2px] bg-slate-900"></span>
                          1. INFRAESTRUCTURA DE LA CALIDAD (CUMPLIMIENTO OBLIGATORIO)
                        </h2>
                        <div className="grid grid-cols-2 gap-5">
                          {[
                            { title: "Normalización (INEN)", content: result.obligatoryRequirements.normalization },
                            { title: "Reglamentación Técnica", content: result.obligatoryRequirements.regulation },
                            { title: "Evaluación Conformidad (SAE)", content: result.obligatoryRequirements.accreditation },
                            { title: "Metrología y Rotulado", content: result.obligatoryRequirements.metrology }
                          ].map((item, idx) => (
                            <div key={idx} className="p-4 bg-white border border-slate-100 shadow-sm rounded-sm">
                              <p className="text-[8px] font-black text-[#991B1B] uppercase tracking-[0.05em] mb-2 pb-2 border-b border-slate-50">{item.title}</p>
                              <p className="text-[9.5px] font-medium leading-[1.45] text-slate-800">{item.content}</p>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section>
                        <h2 className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.1em] text-slate-900 mb-4">
                          <span className="w-8 h-[2px] bg-slate-900"></span>
                          2. ESTRATEGIAS DE COMPETITIVIDAD (OPCIONALES)
                        </h2>
                        <div className="space-y-4">
                          <div className="flex gap-4 p-4 bg-slate-50 border border-slate-200 items-start">
                            <div className="mt-1"><UpcontrolIsotype size={14} color="#A81B1B" /></div>
                            <div>
                                <p className="text-[10px] font-black uppercase text-slate-900 mb-1 leading-none">ISO 9001:2015 - SISTEMA DE GESTION DE CALIDAD</p>
                                <p className="text-[9.5px] font-medium text-slate-600 leading-tight">Certificación de prestigio que garantiza procesos orientados a la mejora continua y satisfacción del cliente.</p>
                            </div>
                          </div>
                          <div className="flex gap-4 p-4 bg-slate-50 border border-slate-200 items-start">
                            <div className="mt-1"><UpcontrolIsotype size={14} color="#A81B1B" /></div>
                            <div>
                                <p className="text-[10px] font-black uppercase text-slate-900 mb-1 leading-none">KAIZEN MEJORAMIENTO</p>
                                <p className="text-[9.5px] font-medium text-slate-600 leading-tight">Filosofía de optimización operativa para la eliminación de desperdicios y maximización de valor productivo.</p>
                            </div>
                          </div>
                        </div>
                      </section>
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-200">
                      <div className="p-4 bg-slate-900 text-white rounded-sm mb-6">
                        <p className="text-[9px] font-medium italic leading-relaxed opacity-95 text-center">
                          "Esta guía técnica ha sido generada por Upcontrol, con herramientas e información disponible públicamente. Para dudas o consultas contáctese con nosotros."
                        </p>
                      </div>

                      <div className="flex justify-between items-end">
                        <div className="space-y-6">
                          <div>
                            <p className="text-[16px] font-black text-slate-900 leading-none">Mauricio Rodríguez Estrada</p>
                            <p className="text-[10px] font-bold text-[#991B1B] uppercase mt-1.5 leading-none">Gerente</p>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-x-12 gap-y-4 bg-slate-50 p-4 rounded-md border border-slate-100">
                            <div className="flex flex-col">
                              <span className="text-[#991B1B] text-[8px] font-black uppercase mb-1 tracking-tight">Correo Electrónico Oficial</span>
                              <span className="text-[12px] font-black text-slate-900 tracking-tight leading-none truncate max-w-[200px]">info@upcontrol.com.ec</span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[#991B1B] text-[8px] font-black uppercase mb-1 tracking-tight">Línea de Contacto Directo</span>
                              <span className="text-[12px] font-black text-slate-900 tracking-tight leading-none">+593 997648189</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[#991B1B] text-[8px] font-black uppercase">LinkedIn:</span>
                              <span className="text-[10px] font-bold text-slate-700">maurodrigueze</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[#991B1B] text-[8px] font-black uppercase">Web Corporativa:</span>
                              <span className="text-[10px] font-bold text-slate-700">www.upcontrol.com.ec</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right space-y-3">
                          <div className="flex justify-end mb-1"><UpcontrolLogo sizeClass="text-lg" /></div>
                          <p className="text-[12px] font-black text-slate-900 uppercase leading-none tracking-tight">Upcontrol S.A.</p>
                          <p className="text-[8px] text-slate-400 font-black uppercase tracking-[0.2em] leading-none">© 2026 UPCONTROL-ECUADOR</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full mt-10 max-w-4xl">
                  <button onClick={handleDownloadPDF} className="bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-[10px] shadow-xl hover:bg-black transition-all flex items-center justify-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                    Descargar Guía PDF
                  </button>
                  <button onClick={() => setStep(2)} className="bg-white border-2 text-slate-500 py-5 rounded-2xl font-black uppercase text-[10px] hover:border-slate-900 transition-colors">Nueva revisión técnica</button>
                  <a href={WHATSAPP_LINK} target="_blank" className="bg-[#25D366] text-white py-5 rounded-2xl font-black uppercase text-[10px] flex items-center justify-center gap-2 shadow-xl hover:brightness-95 transition-all">
                    Contacto WhatsApp
                  </a>
                  <a href={CALENDAR_LINK} target="_blank" className="bg-white border-2 border-slate-900 text-slate-900 py-5 rounded-2xl font-black uppercase text-[10px] hover:bg-slate-900 hover:text-white transition-all flex items-center justify-center">
                    Agendar Cita
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="w-full py-12 px-4 border-t mt-20 flex flex-col items-center opacity-50">
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-300">© 2026 UPCONTROL-ECUADOR | Mauricio Rodríguez Estrada</p>
        <p className="text-[8px] text-slate-300 mt-2 tracking-widest uppercase">Ecuador - Infraestructura de la Calidad de Clase Mundial</p>
      </footer>
    </div>
  );
};

export default App;
