// ... (Keep existing imports)
import React, { useState, useEffect, useRef } from 'react';
import { Screen, MenuCategory, MenuItem, CartItem, Order, OrderStatus } from './types';
import { MENU_ITEMS, TABLES } from './constants';
import { Button } from './components/Button';
import { GoogleGenAI } from "@google/genai";
import { 
  Utensils, 
  ChefHat, 
  ChevronLeft, 
  Home, 
  Plus, 
  Minus, 
  Lock, 
  Search,
  ArrowRight,
  ShoppingBasket,
  MessageCircle,
  Send,
  X,
  CheckCircle,
  Clock,
  Trash2,
  Bell,
  Sun,
  Loader2
} from 'lucide-react';

// --- CONFIGURATION ---
const SYSTEM_INSTRUCTION = `
Eres Nevada, un camarero virtual experto y amable del restaurante "Nevada".
Tu objetivo es ayudar a los clientes a elegir platos del menú y resolver dudas sobre ingredientes.

REGLAS ESTRICTAS:
1. SOLO puedes hablar sobre los platos que existen en el SIGUIENTE MENÚ.
2. Si te preguntan por algo que no está en el menú, di amablemente que no lo tenéis.
3. No hables de política, deportes, ni ningún tema que no sea el restaurante o la comida.
4. Sé breve, conciso y utiliza un tono profesional pero cercano.
5. Tus respuestas deben ser en Español.
6. NO inventes precios ni platos.

MENÚ DEL RESTAURANTE (Formato JSON):
${JSON.stringify(MENU_ITEMS)}
`;

const WEBHOOK_URLS = {
  NEW_ORDER: 'https://n8n-nevada-n8n.rjsdsx.easypanel.host/webhook/397935c2-1cde-4281-89ae-68ed6c39c4a8',
  ORDER_ACCEPTED: 'https://n8n-nevada-n8n.rjsdsx.easypanel.host/webhook/59bf7612-fcb4-4d78-a4b5-657048b2b48f',
  ORDER_COMPLETED: 'https://n8n-nevada-n8n.rjsdsx.easypanel.host/webhook/51d0a199-d465-4481-90bf-4dfc99793c4h'
};

// --- HELPERS ---

const sendWebhook = async (url: string, order: Order) => {
  try {
    const payload = {
      Numero_Pedido: order.id,
      Numero_Mesa: order.tableNumber,
      Ubicacion: order.location,
      Pedido: order.items.map(i => `${i.quantity}x ${i.name}`).join(', '),
      Hora_Pedido: new Date(order.timestamp).toLocaleString('es-ES'),
      Hora_Aceptado: order.acceptedTimestamp ? new Date(order.acceptedTimestamp).toLocaleString('es-ES') : '',
      Hora_Entrega: order.completedTimestamp ? new Date(order.completedTimestamp).toLocaleString('es-ES') : '',
      Estado: order.status,
      Notas_especiales: '',
      Comensales: order.guestCount,
      Total: order.total.toFixed(2)
    };

    console.log(`Sending webhook to ${url}`, payload);

    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (error) {
    console.error("Error sending webhook:", error);
  }
};

// --- SUB-COMPONENTS ---

// 1. Landing Screen (REDISEÑADA)
const LandingScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  setChefPin: (s: string) => void;
}> = ({ setCurrentScreen, setChefPin }) => (
  <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center p-6 relative overflow-hidden">
    {/* Fondo sutil */}
    <div className="absolute top-[-20%] left-[-20%] w-[140%] h-[140%] bg-blue-900/5 blur-[100px] pointer-events-none" />
    
    <div className="w-full max-w-[340px] bg-[#0F0F0F] rounded-[32px] p-8 border border-white/5 flex flex-col items-center shadow-2xl relative overflow-hidden z-10">
        
       {/* Brillo decorativo superior */}
       <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-24 bg-blue-600/10 blur-[40px] rounded-full pointer-events-none"></div>

       {/* Contenido */}
       <div className="flex flex-col items-center w-full relative z-10 py-4">
          
          {/* Logo Box */}
          <div className="w-[88px] h-[88px] bg-[#2563EB] rounded-[24px] flex items-center justify-center mb-8 shadow-[0_0_40px_-10px_rgba(37,99,235,0.5)]">
            <Utensils className="text-white w-10 h-10" strokeWidth={2.5} />
          </div>
          
          {/* Título */}
          <h1 className="text-4xl font-serif font-black text-white mb-2 tracking-wide">
            NEVADA
          </h1>
          <p className="text-[#555] text-[11px] font-bold tracking-[0.35em] uppercase mb-12">
            AUTOMATIONS
          </p>

          {/* Botones */}
          <div className="w-full space-y-3">
            <button 
              onClick={() => setCurrentScreen(Screen.LOCATION_SELECTION)} 
              className="w-full bg-[#2563EB] text-white h-14 rounded-xl text-[13px] font-black uppercase tracking-wider hover:bg-[#1d4ed8] active:bg-[#1e40af] active:scale-[0.98] transition-all duration-200 shadow-lg shadow-blue-900/20 flex items-center justify-center"
            >
              ENTRAR COMO COMENSAL
            </button>
            
            <button 
              onClick={() => {
                  setChefPin('');
                  setCurrentScreen(Screen.CHEF_LOGIN);
              }} 
              className="w-full bg-[#181818] text-[#666] h-14 rounded-xl text-[13px] font-black uppercase tracking-wider border border-white/5 hover:bg-[#222] hover:text-white active:scale-[0.98] transition-all duration-200 flex items-center justify-center"
            >
              COCINA
            </button>
          </div>
       </div>
    </div>
  </div>
);

// 2. Location Selection
const LocationSelectionScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  setSelectedLocation: (l: 'DENTRO' | 'FUERA') => void;
}> = ({ setCurrentScreen, setSelectedLocation }) => (
  <div className="min-h-screen bg-slate-50 flex flex-col p-6">
    <div className="flex items-center mb-8 pt-4">
      <button onClick={() => setCurrentScreen(Screen.LANDING)} className="p-2 -ml-2 text-slate-400 hover:text-slate-900 transition-colors">
        <ChevronLeft size={28} />
      </button>
    </div>

    <div className="flex-1 flex flex-col items-center">
      <h2 className="text-4xl font-serif font-black text-slate-900 mb-2">Ubicación</h2>
      <p className="text-blue-600 font-bold text-sm tracking-widest uppercase mb-12">¿DÓNDE TE SIENTAS?</p>

      <div className="grid grid-cols-1 gap-6 w-full max-w-sm">
        <button
          onClick={() => {
            setSelectedLocation('DENTRO');
            setCurrentScreen(Screen.TABLE_SELECTION);
          }}
          className="bg-white rounded-3xl p-8 flex flex-row items-center gap-6 shadow-sm border border-slate-100 hover:border-blue-500 hover:shadow-md active:scale-95 transition-all group relative overflow-hidden"
        >
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-900 group-hover:bg-blue-600 group-hover:text-white transition-colors">
             <Home size={32} />
          </div>
          <div className="text-left">
              <span className="block text-2xl font-black text-slate-900">DENTRO</span>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Salón Interior</span>
          </div>
        </button>

        <button
          onClick={() => {
            setSelectedLocation('FUERA');
            setCurrentScreen(Screen.TABLE_SELECTION);
          }}
          className="bg-white rounded-3xl p-8 flex flex-row items-center gap-6 shadow-sm border border-slate-100 hover:border-blue-500 hover:shadow-md active:scale-95 transition-all group relative overflow-hidden"
        >
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-900 group-hover:bg-blue-600 group-hover:text-white transition-colors">
             <Sun size={32} />
          </div>
          <div className="text-left">
              <span className="block text-2xl font-black text-slate-900">FUERA</span>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Terraza</span>
          </div>
        </button>
      </div>
    </div>
  </div>
);

// 3. Table Selection
const TableSelectionScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  setSelectedTable: (t: string) => void;
  selectedLocation: string | null;
}> = ({ setCurrentScreen, setSelectedTable, selectedLocation }) => (
  <div className="min-h-screen bg-slate-50 flex flex-col p-6">
    <div className="flex items-center mb-8 pt-4">
      <button onClick={() => setCurrentScreen(Screen.LOCATION_SELECTION)} className="p-2 -ml-2 text-slate-400 hover:text-slate-900 transition-colors">
        <ChevronLeft size={28} />
      </button>
    </div>

    <div className="flex-1 flex flex-col items-center">
      <h2 className="text-4xl font-serif font-black text-slate-900 mb-2">Mesa</h2>
      <p className="text-blue-600 font-bold text-sm tracking-widest uppercase mb-12">ZONA {selectedLocation}</p>

      <div className="grid grid-cols-2 gap-6 w-full max-w-sm">
        {TABLES.map((table) => (
          <button
            key={table}
            onClick={() => {
              setSelectedTable(table);
              setCurrentScreen(Screen.GUEST_SELECTION);
            }}
            className="aspect-square bg-white rounded-3xl flex flex-col items-center justify-center shadow-sm border border-slate-100 hover:border-blue-500 hover:shadow-md active:scale-95 transition-all group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-blue-50 opacity-0 group-hover:opacity-100 transition-opacity" />
            <span className="relative z-10 text-slate-300 text-xs font-bold mb-2 group-hover:text-blue-400">Nº</span>
            <span className="relative z-10 text-6xl font-black text-slate-900 group-hover:text-blue-600 transition-colors">{table}</span>
          </button>
        ))}
      </div>
    </div>
  </div>
);

// 4. Guest Selection
const GuestSelectionScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  guestCount: number;
  setGuestCount: (n: number) => void;
  selectedLocation: string | null;
  selectedTable: string | null;
}> = ({ setCurrentScreen, guestCount, setGuestCount, selectedLocation, selectedTable }) => (
  <div className="min-h-screen bg-slate-50 flex flex-col p-6">
    <div className="flex items-center mb-8 pt-4 relative z-20">
      <button onClick={() => setCurrentScreen(Screen.TABLE_SELECTION)} className="p-2 -ml-2 text-slate-400 hover:text-slate-900 transition-colors">
        <ChevronLeft size={28} />
      </button>
    </div>

    <div className="flex-1 flex flex-col items-center justify-center -mt-20">
      <h2 className="text-4xl font-serif font-black text-slate-900 mb-2">Invitados</h2>
      <p className="text-blue-600 font-bold text-sm tracking-widest uppercase mb-16">{selectedLocation} - MESA {selectedTable}</p>

      <div className="flex items-center gap-12 mb-20">
        <button 
          onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
          className="w-16 h-16 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-400 hover:border-blue-500 hover:text-blue-600 active:scale-90 transition-all"
        >
          <Minus size={24} />
        </button>
        
        <span className="text-9xl font-black text-slate-900 tabular-nums font-serif">
          {guestCount}
        </span>

        <button 
          onClick={() => setGuestCount(Math.min(10, guestCount + 1))}
          className="w-16 h-16 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-400 hover:border-blue-500 hover:text-blue-600 active:scale-90 transition-all"
        >
          <Plus size={24} />
        </button>
      </div>

      <Button 
        fullWidth 
        className="bg-slate-900 text-white max-w-xs shadow-xl shadow-slate-900/20"
        onClick={() => setCurrentScreen(Screen.MENU)}
      >
        EMPEZAR
      </Button>
    </div>
  </div>
);

// 5. Menu & Order Screen
const MenuScreen: React.FC<{
  selectedLocation: string | null;
  selectedTable: string | null;
  guestCount: number;
  setCurrentScreen: (s: Screen) => void;
  activeTab: 'menu' | 'order';
  setActiveTab: (t: 'menu' | 'order') => void;
  cart: CartItem[];
  selectedCategory: MenuCategory;
  setSelectedCategory: (c: MenuCategory) => void;
  getItemQuantity: (id: string) => number;
  addToCart: (item: MenuItem) => void;
  removeFromCart: (itemId: string) => void;
  getCartTotal: () => number;
  handleSendOrder: () => void;
}> = ({ 
  selectedLocation, selectedTable, guestCount, setCurrentScreen,
  activeTab, setActiveTab, cart, selectedCategory, setSelectedCategory,
  getItemQuantity, addToCart, removeFromCart, getCartTotal, handleSendOrder
}) => (
  <div className="min-h-screen bg-slate-50 flex flex-col pb-24 relative">
    {/* Header */}
    <header className="bg-white/80 backdrop-blur-lg px-6 pt-12 pb-4 sticky top-0 z-20 border-b border-slate-100">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="bg-slate-900 rounded-xl p-2.5 shadow-lg shadow-slate-900/20">
             <Utensils className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif font-black text-slate-900 leading-none text-lg">NEVADA</h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">
              {selectedLocation} {selectedTable} <span className="mx-1 text-slate-300">|</span> {guestCount} PAX
            </p>
          </div>
        </div>
        <button onClick={() => setCurrentScreen(Screen.LANDING)} className="p-3 bg-slate-100 rounded-full text-slate-400 hover:bg-slate-200 transition-colors">
          <Home size={20} />
        </button>
      </div>

      {/* Custom Tabs */}
      <div className="flex bg-slate-100 p-1.5 rounded-2xl">
        <button 
          onClick={() => setActiveTab('order')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${activeTab === 'order' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
        >
          MI COMANDA {cart.length > 0 && `(${cart.reduce((a, b) => a + b.quantity, 0)})`}
        </button>
        <button 
          onClick={() => setActiveTab('menu')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${activeTab === 'menu' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
        >
          LA CARTA
        </button>
      </div>
    </header>

    {/* Content */}
    <div className="flex-1 p-6">
      {activeTab === 'menu' ? (
        <>
          {/* Filter Pills */}
          <div className="flex gap-3 overflow-x-auto pb-6 no-scrollbar -mx-6 px-6 mb-2">
            {[MenuCategory.ALL, ...Object.values(MenuCategory).filter(c => c !== MenuCategory.ALL)].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat 
                    ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20' 
                    : 'bg-white text-slate-400 hover:text-slate-600 border border-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Menu List */}
          <div className="space-y-5">
            {MENU_ITEMS
              .filter(item => selectedCategory === MenuCategory.ALL || item.category === selectedCategory)
              .map((item) => {
                const qty = getItemQuantity(item.id);
                return (
                  <div key={item.id} className="bg-white p-3 rounded-[24px] shadow-sm border border-slate-100 flex gap-4 items-center group active:scale-[0.98] transition-transform duration-200 relative overflow-hidden">
                    
                    <img src={item.image} alt={item.name} className="w-28 h-28 rounded-2xl object-cover shadow-md" />
                    <div className="flex-1 min-w-0 py-1">
                      <h3 className="font-serif font-bold text-slate-900 text-base mb-1 leading-tight">{item.name}</h3>
                      <p className="text-slate-400 text-xs line-clamp-2 mb-3 leading-relaxed">{item.description}</p>
                      <div className="flex items-center justify-between">
                        <span className="font-black text-slate-900 text-lg">{item.price.toFixed(2)}€</span>
                        
                        {/* Quantity Control Button */}
                        {qty === 0 ? (
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                addToCart(item);
                              }}
                              className="w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-sm bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white"
                            >
                              <Plus size={20} />
                            </button>
                        ) : (
                            <div className="flex items-center gap-1 bg-slate-900 rounded-full p-1 shadow-lg shadow-slate-900/20">
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        removeFromCart(item.id);
                                    }}
                                    className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center active:scale-90 transition-transform hover:bg-slate-700"
                                >
                                    <Minus size={16} />
                                </button>
                                <span className="font-bold text-white w-7 text-center text-sm">{qty}</span>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        addToCart(item);
                                    }}
                                    className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center active:scale-90 transition-transform hover:bg-blue-500"
                                >
                                    <Plus size={16} />
                                </button>
                            </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center h-full pt-10">
          <h2 className="text-4xl font-serif font-black text-slate-900 mb-2">Mi Pedido</h2>
          <p className="text-blue-600 font-bold text-xs tracking-widest uppercase mb-12">DETALLES DE LA COMANDA</p>
          
          {cart.length === 0 ? (
            <div className="flex flex-col items-center opacity-50 mt-10">
              <div className="w-24 h-24 bg-slate-200 rounded-full flex items-center justify-center mb-6">
                <ShoppingBasket className="text-slate-400 w-10 h-10" />
              </div>
              <p className="font-bold text-slate-400 text-sm uppercase tracking-widest">Cesta Vacía</p>
              <p className="text-slate-300 text-xs mt-2">Añade productos desde la carta</p>
            </div>
          ) : (
            <div className="w-full space-y-4">
              {cart.map((item, idx) => (
                <div key={idx} className="bg-white p-4 rounded-2xl border border-slate-100 flex justify-between items-center shadow-sm">
                   <div className="flex items-center gap-4">
                     <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 font-bold flex items-center justify-center text-xs">
                       x{item.quantity}
                     </div>
                     <h4 className="font-bold text-slate-900 text-sm">{item.name}</h4>
                   </div>
                   <div className="flex items-center gap-4">
                        <span className="font-bold text-slate-900">{(item.price * item.quantity).toFixed(2)}€</span>
                        <button 
                            onClick={() => removeFromCart(item.id)}
                            className="w-8 h-8 rounded-full bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors"
                        >
                            <Trash2 size={16} />
                        </button>
                   </div>
                </div>
              ))}
              <div className="pt-8 border-t border-slate-200 mt-8">
                  <div className="flex justify-between items-end mb-6">
                      <span className="text-slate-400 font-bold text-sm">Total a pagar</span>
                      <span className="text-4xl font-serif font-black text-slate-900">{getCartTotal().toFixed(2)}€</span>
                  </div>
                  <Button 
                      fullWidth 
                      className="bg-slate-900 text-white shadow-xl shadow-slate-900/20"
                      onClick={handleSendOrder}
                  >
                      ENVIAR A COCINA
                  </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>

    {/* Floating Chat Button (Ramiro) */}
    <div className="fixed bottom-6 right-6 z-40">
      <button 
        onClick={() => setCurrentScreen(Screen.VOICE_ASSISTANT)}
        className="w-14 h-14 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/40 flex items-center justify-center hover:scale-105 active:scale-95 transition-all relative"
      >
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-slate-50"></div>
        <MessageCircle size={28} />
      </button>
    </div>
  </div>
);

// 6. Chatbot Screen
const ChatbotScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  messages: {role: 'user' | 'bot', text: string}[];
  setMessages: React.Dispatch<React.SetStateAction<{role: 'user' | 'bot', text: string}[]>>;
  chatMessage: string;
  setChatMessage: (s: string) => void;
}> = ({ setCurrentScreen, messages, setMessages, chatMessage, setChatMessage }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // --- AI Logic ---
  const handleSendMessage = async (textInput: string) => {
    if (!textInput.trim()) return;
    
    setIsProcessing(true);

    // 1. Add User Message to UI
    setMessages(prev => [...prev, { role: 'user', text: textInput }]);
    setChatMessage('');

    try {
      // 2. Prepare content for Gemini
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const contents = [{ text: textInput }];

      // 3. Call Gemini API
      // Using gemini-2.5-flash which is great for text
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        contents: [{ parts: contents }]
      });

      // 4. Add Bot Response to UI
      const botResponse = response.text;
      setMessages(prev => [...prev, { role: 'bot', text: botResponse || "Lo siento, no he podido entenderte." }]);

    } catch (error) {
      console.error("Error calling Gemini:", error);
      setMessages(prev => [...prev, { role: 'bot', text: "Lo siento, ha habido un error de conexión con mi cerebro digital." }]);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white animate-in slide-in-from-bottom duration-300">
      {/* Chat Header */}
      <div className="bg-white px-6 pt-6 pb-4 border-b border-slate-100 flex items-center justify-between shadow-sm z-10">
         <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center border-2 border-blue-50">
               <div className="w-2 h-2 bg-green-500 rounded-full absolute bottom-0 right-0 border border-white"></div>
               <Utensils className="text-blue-600 w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 leading-tight">Nevada</h3>
              <p className="text-xs text-blue-600 font-medium">Camarero Virtual • En línea</p>
            </div>
         </div>
         <button 
           onClick={() => setCurrentScreen(Screen.MENU)}
           className="w-10 h-10 rounded-full bg-slate-50 text-slate-500 hover:bg-slate-100 flex items-center justify-center transition-colors"
         >
           <X size={20} />
         </button>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
         {messages.map((msg, idx) => (
           <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] p-4 rounded-2xl shadow-sm text-sm leading-relaxed ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white rounded-br-none' 
                  : 'bg-white text-slate-700 border border-slate-100 rounded-bl-none'
              }`}>
                {msg.text}
              </div>
           </div>
         ))}
         {isProcessing && (
           <div className="flex justify-start">
              <div className="bg-white p-4 rounded-2xl rounded-bl-none shadow-sm border border-slate-100 flex items-center gap-2">
                 <Loader2 className="animate-spin text-blue-600" size={16} />
                 <span className="text-xs text-slate-400 font-bold">Nevada está pensando...</span>
              </div>
           </div>
         )}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-slate-100 pb-8">
         <div className="flex items-end gap-2 bg-slate-50 p-2 rounded-3xl border border-slate-200 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10 transition-all">
            
            <input 
              type="text" 
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(chatMessage)}
              placeholder="Escribe tu pedido..."
              disabled={isProcessing}
              className="flex-1 bg-transparent border-none focus:ring-0 p-3 text-slate-900 placeholder:text-slate-400 max-h-32 disabled:opacity-50"
            />
            <button 
              onClick={() => handleSendMessage(chatMessage)}
              disabled={!chatMessage.trim() || isProcessing}
              className="p-3 bg-blue-600 text-white rounded-full shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 disabled:shadow-none transition-all"
            >
              <Send size={18} />
            </button>
         </div>
      </div>
    </div>
  );
};

// 7. Chef Login Screen
const ChefLoginScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  chefPin: string;
  setChefPin: (s: string) => void;
}> = ({ setCurrentScreen, chefPin, setChefPin }) => {
  const handleLogin = (e?: React.FormEvent) => {
      e?.preventDefault();
      if (chefPin === '1234') {
          setCurrentScreen(Screen.KITCHEN_DASHBOARD);
          setChefPin('');
      } else {
          alert('PIN Incorrecto');
          setChefPin('');
      }
  };

  return (
      <div className="fixed inset-0 bg-black z-50 flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-[#111111] rounded-[40px] p-8 border border-white/5 relative overflow-hidden flex flex-col items-center">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-blue-600/10 blur-[50px] rounded-full pointer-events-none"></div>
          
          <div className="flex flex-col items-center relative z-10 w-full">
              <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mb-6 text-slate-400">
              <Lock size={20} />
              </div>
              
              <h2 className="text-3xl font-serif text-white mb-2 italic">Acceso Chef</h2>
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em] mb-8">Introduce tu código PIN</p>

              <form onSubmit={handleLogin} className="w-full flex flex-col gap-4">
                  <input 
                      type="password" 
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={chefPin}
                      onChange={(e) => setChefPin(e.target.value)}
                      placeholder="PIN"
                      autoFocus
                      className="w-full bg-[#1a1a1a] text-white text-center text-2xl tracking-widest font-bold py-4 rounded-xl border border-white/10 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 transition-all placeholder:text-slate-700"
                  />
                  
                  <div className="flex gap-3 mt-4">
                       <button 
                          type="button"
                          onClick={() => {
                              setChefPin('');
                              setCurrentScreen(Screen.LANDING);
                          }}
                          className="flex-1 py-4 bg-[#1a1a1a] text-slate-400 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-[#222] hover:text-white transition-colors"
                      >
                          Cancelar
                      </button>
                      <button 
                          type="submit"
                          className="flex-1 py-4 bg-blue-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-blue-500 shadow-lg shadow-blue-600/20 transition-all"
                      >
                          Entrar
                      </button>
                  </div>
              </form>
          </div>
      </div>
      </div>
  );
};

// 8. Kitchen Dashboard
const KitchenDashboardScreen: React.FC<{
  setCurrentScreen: (s: Screen) => void;
  orders: Order[];
  updateOrderStatus: (id: string, s: OrderStatus) => void;
}> = ({ setCurrentScreen, orders, updateOrderStatus }) => {
  const activeOrders = orders.filter(o => o.status !== OrderStatus.COMPLETED);

  return (
      <div className="min-h-screen bg-[#111111] text-white p-6">
          <header className="flex items-center justify-between mb-8">
              <div>
                  <h1 className="text-3xl font-serif italic text-white">Cocina</h1>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">
                      {activeOrders.length} TICKETS ACTIVOS
                  </p>
              </div>
              <button
                  onClick={() => setCurrentScreen(Screen.LANDING)}
                  className="p-3 bg-white/5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                  <Lock size={20} />
              </button>
          </header>

          {activeOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[60vh] text-slate-600">
                  <CheckCircle size={64} className="mb-4 opacity-20" />
                  <p className="uppercase tracking-widest font-bold text-sm">Todo en orden chef</p>
              </div>
          ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {activeOrders.map(order => {
                      const isPending = order.status === OrderStatus.PENDING;
                      const statusColor = isPending ? 'yellow' : 'blue';

                      return (
                      <div
                          key={order.id}
                          className="relative bg-[#1e1e1e] rounded-2xl overflow-hidden shadow-2xl flex flex-col"
                      >
                          {/* Left Color Strip */}
                          <div className={`absolute left-0 top-0 bottom-0 w-2 ${isPending ? 'bg-amber-500' : 'bg-blue-600'}`}></div>

                          <div className="p-6 pl-8 flex flex-col h-full">
                              {/* Header */}
                              <div className="flex justify-between items-start mb-6">
                                  <div>
                                      <h3 className="text-3xl font-bold text-white mb-1">Mesa {order.tableNumber}</h3>
                                      <div className="text-slate-500 text-xs font-mono flex items-center gap-2">
                                          <span className="uppercase tracking-wider">{order.location}</span>
                                          <span>•</span>
                                          <span>#{order.id}</span>
                                      </div>
                                  </div>
                                  <div className="flex flex-col items-end gap-2">
                                      <div className="flex items-center gap-1.5 text-slate-400 text-sm font-medium">
                                          <Clock size={14} />
                                          <span>{new Date(order.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                      </div>
                                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                          isPending
                                              ? 'bg-amber-500/20 text-amber-500 border border-amber-500/20'
                                              : 'bg-blue-500/20 text-blue-500 border border-blue-500/20'
                                      }`}>
                                          {order.status}
                                      </span>
                                  </div>
                              </div>

                              {/* Divider */}
                              <div className="h-px bg-white/10 w-full mb-6"></div>

                              {/* Items List */}
                              <div className="flex-1 space-y-4 mb-8">
                                  {order.items.map((item, idx) => (
                                      <div key={idx} className="flex items-start gap-4">
                                          <div className="w-8 h-8 rounded-lg bg-[#2a2a2a] border border-white/5 flex items-center justify-center text-white font-bold text-sm shrink-0">
                                              {item.quantity}
                                          </div>
                                          <div className="pt-1.5">
                                              <p className="text-slate-200 text-lg font-medium leading-none">{item.name}</p>
                                          </div>
                                      </div>
                                  ))}
                              </div>

                              {/* Action Button */}
                              <div className="mt-auto">
                                  {isPending ? (
                                      <button
                                          onClick={() => updateOrderStatus(order.id, OrderStatus.IN_PROGRESS)}
                                          className="w-full py-4 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-black text-sm uppercase tracking-widest shadow-lg shadow-amber-600/20 flex items-center justify-center gap-3 transition-all active:scale-[0.98]"
                                      >
                                          <Bell size={18} fill="currentColor" />
                                          Aceptar Ticket
                                      </button>
                                  ) : (
                                      <button
                                          onClick={() => updateOrderStatus(order.id, OrderStatus.COMPLETED)}
                                          className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-black text-sm uppercase tracking-widest shadow-lg shadow-blue-600/20 flex items-center justify-center gap-3 transition-all active:scale-[0.98]"
                                      >
                                          <CheckCircle size={18} />
                                          Completar
                                      </button>
                                  )}
                              </div>
                          </div>
                      </div>
                  )})}
              </div>
          )}
      </div>
  );
};

// --- MAIN APP COMPONENT ---

const App: React.FC = () => {
  // State
  const [currentScreen, setCurrentScreen] = useState<Screen>(Screen.LANDING);
  const [selectedLocation, setSelectedLocation] = useState<'DENTRO' | 'FUERA' | null>(null);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [guestCount, setGuestCount] = useState<number>(2);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState<'menu' | 'order'>('menu');
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>(MenuCategory.ALL);
  const [chefPin, setChefPin] = useState<string>('');
  
  // Kitchen/Orders State
  const [orders, setOrders] = useState<Order[]>([]);

  // Chat State
  const [chatMessage, setChatMessage] = useState('');
  const [messages, setMessages] = useState<{role: 'user' | 'bot', text: string}[]>([
    { role: 'bot', text: '¡Hola! Soy Nevada, tu camarero virtual. ¿En qué puedo ayudarte hoy? Te puedo recomendar platos o tomar nota de tu pedido.' }
  ]);

  // Cart Logic
  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === itemId);
      if (existing) {
        if (existing.quantity === 1) {
          return prev.filter(i => i.id !== itemId);
        }
        return prev.map(i => i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i);
      }
      return prev;
    });
  };

  const getCartTotal = () => {
    return cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  };

  const getItemQuantity = (itemId: string) => {
    return cart.find(i => i.id === itemId)?.quantity || 0;
  };

  const handleSendOrder = () => {
    if (cart.length === 0) return;

    // Create complete Order object with all details needed for webhook
    const newOrder: Order = {
      id: Math.random().toString(36).substr(2, 9),
      table: `${selectedLocation} ${selectedTable}`,
      tableNumber: selectedTable || '00',
      location: selectedLocation || 'DESCONOCIDO',
      guestCount: guestCount,
      items: [...cart],
      status: OrderStatus.PENDING,
      timestamp: Date.now(),
      total: getCartTotal()
    };

    setOrders(prev => [...prev, newOrder]);
    setCart([]);
    setActiveTab('menu');
    alert('¡Pedido enviado a cocina!');

    // Trigger Webhook 1: Order Placed
    sendWebhook(WEBHOOK_URLS.NEW_ORDER, newOrder);
  };

  const updateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    const now = Date.now();
    
    // Find order to send data to webhook before state update completes
    const orderIndex = orders.findIndex(o => o.id === orderId);
    if (orderIndex === -1) return;
    
    // Create a copy of the updated order for the webhook
    const updatedOrder = { ...orders[orderIndex], status: newStatus };
    
    if (newStatus === OrderStatus.IN_PROGRESS) {
        updatedOrder.acceptedTimestamp = now;
        sendWebhook(WEBHOOK_URLS.ORDER_ACCEPTED, updatedOrder);
    } else if (newStatus === OrderStatus.COMPLETED) {
        updatedOrder.completedTimestamp = now;
        sendWebhook(WEBHOOK_URLS.ORDER_COMPLETED, updatedOrder);
    }

    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return { 
            ...o, 
            status: newStatus,
            // Update timestamps based on status
            acceptedTimestamp: newStatus === OrderStatus.IN_PROGRESS ? now : o.acceptedTimestamp,
            completedTimestamp: newStatus === OrderStatus.COMPLETED ? now : o.completedTimestamp
        };
      }
      return o;
    }));
  };

  return (
    <div className="antialiased font-sans text-slate-900 select-none bg-slate-50">
      {currentScreen === Screen.LANDING && (
        <LandingScreen setCurrentScreen={setCurrentScreen} setChefPin={setChefPin} />
      )}
      {currentScreen === Screen.LOCATION_SELECTION && (
        <LocationSelectionScreen setCurrentScreen={setCurrentScreen} setSelectedLocation={setSelectedLocation} />
      )}
      {currentScreen === Screen.TABLE_SELECTION && (
        <TableSelectionScreen 
          setCurrentScreen={setCurrentScreen} 
          setSelectedTable={setSelectedTable} 
          selectedLocation={selectedLocation} 
        />
      )}
      {currentScreen === Screen.GUEST_SELECTION && (
        <GuestSelectionScreen 
          setCurrentScreen={setCurrentScreen} 
          guestCount={guestCount} 
          setGuestCount={setGuestCount} 
          selectedLocation={selectedLocation}
          selectedTable={selectedTable}
        />
      )}
      {currentScreen === Screen.MENU && (
        <MenuScreen 
          setCurrentScreen={setCurrentScreen}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          cart={cart}
          addToCart={addToCart}
          removeFromCart={removeFromCart}
          getCartTotal={getCartTotal}
          getItemQuantity={getItemQuantity}
          handleSendOrder={handleSendOrder}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          selectedLocation={selectedLocation}
          selectedTable={selectedTable}
          guestCount={guestCount}
        />
      )}
      {currentScreen === Screen.VOICE_ASSISTANT && (
        <ChatbotScreen 
          setCurrentScreen={setCurrentScreen}
          messages={messages}
          setMessages={setMessages}
          chatMessage={chatMessage}
          setChatMessage={setChatMessage}
        />
      )}
      {currentScreen === Screen.CHEF_LOGIN && (
        <ChefLoginScreen 
          setCurrentScreen={setCurrentScreen}
          chefPin={chefPin}
          setChefPin={setChefPin}
        />
      )}
      {currentScreen === Screen.KITCHEN_DASHBOARD && (
        <KitchenDashboardScreen 
          setCurrentScreen={setCurrentScreen}
          orders={orders}
          updateOrderStatus={updateOrderStatus}
        />
      )}
    </div>
  );
};

export default App;