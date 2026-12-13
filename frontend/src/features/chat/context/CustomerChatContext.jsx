import { createContext, useContext, useState } from 'react';

const CustomerChatContext = createContext(null);

export const CustomerChatProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState('ai');

  const openChat = () => {
    setMode('human');
    setIsOpen(true);
  };
  const openAiChat = () => {
    setMode('ai');
    setIsOpen(true);
  };
  const switchToAI = () => setMode('ai');
  const closeChat = () => setIsOpen(false);
  const toggleChat = () => setIsOpen(prev => !prev);

  return (
    <CustomerChatContext.Provider
      value={{
        isOpen,
        mode,
        openChat,
        openAiChat,
        switchToAI,
        closeChat,
        toggleChat
      }}
    >
      {children}
    </CustomerChatContext.Provider>
  );
};

export const useCustomerChatContext = () => {
  const context = useContext(CustomerChatContext);

  if (!context) {
    throw new Error(
      'useCustomerChatContext must be used within CustomerChatProvider'
    );
  }

  return context;
};