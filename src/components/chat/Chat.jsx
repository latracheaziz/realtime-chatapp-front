import { useEffect, useRef, useState } from "react";
import "./chat.css";
import EmojiPicker from "emoji-picker-react";
import {
  arrayUnion,
  doc,
  getDoc,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import { useChatStore } from "../../lib/chatStore";
import { useUserStore } from "../../lib/userStore";
import upload from "../../lib/upload";
import { format } from "timeago.js";

const Chat = () => {
  // On stocke le chat actuel et ses messages
  const [chat, setChat] = useState({ messages: [] });
  // Pour ouvrir/fermer le picker emoji
  const [open, setOpen] = useState(false);
  // Texte du message en cours
  const [text, setText] = useState("");
  // Image à envoyer
  const [img, setImg] = useState({
    file: null,
    url: "",
  });

  // Infos utilisateur courant
  const { currentUser } = useUserStore();
  // Infos sur le chat actuel
  const { chatId, user, isCurrentUserBlocked, isReceiverBlocked } =
    useChatStore();

  // Pour faire défiler automatiquement en bas des messages
  const endRef = useRef(null);

  // Quand les messages changent, scroll automatique
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat?.messages]);

  // Écoute les changements dans le chat en temps réel
  useEffect(() => {
    if (!chatId) return;

    const unSub = onSnapshot(doc(db, "chats", chatId), (res) => {
      if (res.exists()) {
        setChat(res.data()); // met à jour les messages
      } else {
        setChat({ messages: [] }); // chat vide
      }
    });

    return () => {
      unSub(); // désabonnement quand le composant se détruit
    };
  }, [chatId]);

  // Quand on clique sur un emoji
  const handleEmoji = (e) => {
    setText((prev) => prev + e.emoji); // ajoute emoji au texte
    setOpen(false); // ferme le picker
  };

  // Quand on choisit une image
  const handleImg = (e) => {
    if (e.target.files[0]) {
      setImg({
        file: e.target.files[0],
        url: URL.createObjectURL(e.target.files[0]), // aperçu local
      });
    }
  };

  // Envoyer message
  const handleSend = async () => {
    if (text === "") return; // pas de texte => rien

    let imgUrl = null;

    try {
      // Upload image si elle existe
      if (img.file) {
        imgUrl = await upload(img.file);
      }

      // Ajouter message dans Firebase
      await updateDoc(doc(db, "chats", chatId), {
        messages: arrayUnion({
          senderId: currentUser.id,
          text,
          createdAt: new Date(),
          ...(imgUrl && { img: imgUrl }), // si image, on ajoute
        }),
      });

      // Mettre à jour le dernier message dans "userchats" pour les deux utilisateurs
      const userIDs = [currentUser.id, user.id];

      userIDs.forEach(async (id) => {
        const userChatsRef = doc(db, "userchats", id);
        const userChatsSnapshot = await getDoc(userChatsRef);

        if (userChatsSnapshot.exists()) {
          const userChatsData = userChatsSnapshot.data();

          const chatIndex = userChatsData.chats.findIndex(
            (c) => c.chatId === chatId
          );

          if (chatIndex !== -1) {
            userChatsData.chats[chatIndex].lastMessage = text; // dernier message
            userChatsData.chats[chatIndex].isSeen =
              id === currentUser.id ? true : false; // vu ou pas
            userChatsData.chats[chatIndex].updatedAt = Date.now();

            await updateDoc(userChatsRef, {
              chats: userChatsData.chats,
            });
          }
        }
      });
    } catch (err) {
      console.log(err);
    } finally {
      // Réinitialiser input texte et image
      setImg({
        file: null,
        url: "",
      });
      setText("");
    }
  };

  return (
    <div className="chat">
      {/* En-tête du chat */}
      <div className="top">
        <div className="user">
          <img src={user?.avatar || "./avatar.png"} alt="" />
          <div className="texts">
            <span>{user?.username}</span>
            <p>Lorem ipsum dolor, sit amet.</p>
          </div>
        </div>
        <div className="icons">
          <img src="./phone.png" alt="" />
          <img src="./video.png" alt="" />
          <img src="./info.png" alt="" />
        </div>
      </div>

      {/* Messages */}
      <div className="center">
        {chat?.messages?.map((message, index) => (
          <div
            className={
              message.senderId === currentUser?.id ? "message own" : "message"
            }
            key={message?.createdAt?.toMillis?.() || index}
          >
            <div className="texts">
              {message.img && <img src={message.img} alt="" />}
              <p>{message.text}</p>
              <span>{message.createdAt && format(message.createdAt.toDate())}</span>
            </div>
          </div>
        ))}
        {/* Aperçu de l'image avant envoi */}
        {img.url && (
          <div className="message own">
            <div className="texts">
              <img src={img.url} alt="" />
            </div>
          </div>
        )}
        <div ref={endRef}></div> {/* pour scroll automatique */}
      </div>

      {/* Input et boutons */}
      <div className="bottom">
        <div className="icons">
          <label htmlFor="file">
            <img src="./img.png" alt="" />
          </label>
          <input
            type="file"
            id="file"
            style={{ display: "none" }}
            onChange={handleImg}
          />
          <img src="./camera.png" alt="" />
          <img src="./mic.png" alt="" />
        </div>
        <input
          type="text"
          placeholder={
            isCurrentUserBlocked || isReceiverBlocked
              ? "You cannot send a message"
              : "Type a message..."
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={isCurrentUserBlocked || isReceiverBlocked}
        />
        <div className="emoji">
          <img
            src="./emoji.png"
            alt=""
            onClick={() => setOpen((prev) => !prev)}
          />
          <div className="picker">
            <EmojiPicker open={open} onEmojiClick={handleEmoji} />
          </div>
        </div>
        <button
          className="sendButton"
          onClick={handleSend}
          disabled={isCurrentUserBlocked || isReceiverBlocked}
        >
          Send
        </button>
      </div>
    </div>
  );
};

export default Chat;
