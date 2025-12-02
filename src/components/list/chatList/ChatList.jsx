import { useEffect, useState } from "react";
import "./chatList.css";
import AddUser from "./addUser/addUser";
import { useUserStore } from "../../../lib/userStore";
import {
  doc,
  getDoc,
  onSnapshot,
  updateDoc,
  collection,
  getDocs,
  setDoc,
  serverTimestamp,
  arrayUnion
} from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { useChatStore } from "../../../lib/chatStore";

const ChatList = () => {
  const [allUsers, setAllUsers] = useState([]);
  const [existingChats, setExistingChats] = useState({});
  const [addMode, setAddMode] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);

  const { currentUser } = useUserStore();
  const { chatId, changeChat } = useChatStore();

  // Fetch all users from database
  useEffect(() => {
    const fetchAllUsers = async () => {
      try {
        setLoading(true);
        const usersRef = collection(db, "users");
        const usersSnapshot = await getDocs(usersRef);

        const usersList = [];
        usersSnapshot.forEach((doc) => {
          const userData = doc.data();
          // Don't include current user in the list
          if (userData.id !== currentUser.id) {
            usersList.push({
              ...userData,
              id: doc.id
            });
          }
        });

        setAllUsers(usersList);
        console.log("Fetched users:", usersList.length);
      } catch (err) {
        console.error("Error fetching users:", err);
      } finally {
        setLoading(false);
      }
    };

    if (currentUser?.id) {
      fetchAllUsers();
    }
  }, [currentUser.id]);

  // Listen to existing chats
  useEffect(() => {
    if (!currentUser?.id) return;

    const unSub = onSnapshot(
      doc(db, "userchats", currentUser.id),
      async (res) => {
        if (res.exists()) {
          const data = res.data();
          const chats = data.chats || [];

          // Create a map of existing chats by receiverId
          const chatsMap = {};
          chats.forEach(chat => {
            chatsMap[chat.receiverId] = chat;
          });

          setExistingChats(chatsMap);
        }
      }
    );

    return () => {
      unSub();
    };
  }, [currentUser.id]);

  // Create or open a chat with a user
  const handleSelectUser = async (user) => {
    try {
      // Check if chat already exists
      const existingChat = existingChats[user.id];

      if (existingChat) {
        // Open existing chat
        changeChat(existingChat.chatId, user);

        // Mark as seen if needed
        if (!existingChat.isSeen) {
          const userChatsRef = doc(db, "userchats", currentUser.id);
          const chatsArray = Object.values(existingChats);
          const chatIndex = chatsArray.findIndex(c => c.chatId === existingChat.chatId);

          if (chatIndex !== -1) {
            chatsArray[chatIndex].isSeen = true;
            await updateDoc(userChatsRef, {
              chats: chatsArray
            });
          }
        }
      } else {
        // Create new chat
        console.log("Creating new chat with user:", user.username);

        // Create new chat document
        const chatRef = doc(collection(db, "chats"));
        await setDoc(chatRef, {
          createdAt: serverTimestamp(),
          messages: []
        });

        // Update userchats for both users
        const userChatsRef = doc(db, "userchats", user.id);
        const currentUserChatsRef = doc(db, "userchats", currentUser.id);

        // Check if userchats documents exist, create if they don't
        const userChatsDoc = await getDoc(userChatsRef);
        if (!userChatsDoc.exists()) {
          await setDoc(userChatsRef, { chats: [] });
        }

        const currentUserChatsDoc = await getDoc(currentUserChatsRef);
        if (!currentUserChatsDoc.exists()) {
          await setDoc(currentUserChatsRef, { chats: [] });
        }

        // Add chat to both users
        await updateDoc(userChatsRef, {
          chats: arrayUnion({
            chatId: chatRef.id,
            lastMessage: "",
            receiverId: currentUser.id,
            updatedAt: Date.now(),
            isSeen: false
          })
        });

        await updateDoc(currentUserChatsRef, {
          chats: arrayUnion({
            chatId: chatRef.id,
            lastMessage: "",
            receiverId: user.id,
            updatedAt: Date.now(),
            isSeen: true
          })
        });

        // Open the new chat
        changeChat(chatRef.id, user);
        console.log("New chat created successfully!");
      }
    } catch (err) {
      console.error("Error handling user selection:", err);
    }
  };

  // Filter users based on search input
  const filteredUsers = allUsers.filter((user) =>
    user.username?.toLowerCase().includes(input.toLowerCase())
  );

  // Sort users: users with chats first (sorted by last message), then users without chats
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    const chatA = existingChats[a.id];
    const chatB = existingChats[b.id];

    // Both have chats - sort by last update time
    if (chatA && chatB) {
      return (chatB.updatedAt || 0) - (chatA.updatedAt || 0);
    }
    // Only A has chat - A comes first
    if (chatA && !chatB) return -1;
    // Only B has chat - B comes first
    if (!chatA && chatB) return 1;
    // Neither has chat - sort alphabetically
    return a.username.localeCompare(b.username);
  });

  if (loading) {
    return (
      <div className="chatList">
        <div className="loading" style={{ padding: "20px", textAlign: "center" }}>
          Loading users...
        </div>
      </div>
    );
  }

  return (
    <div className="chatList">
      <div className="search">
        <div className="searchBar">
          <img src="./search.png" alt="" />
          <input
            type="text"
            placeholder="Search users..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </div>
        <img
          src={addMode ? "./minus.png" : "./plus.png"}
          alt=""
          className="add"
          onClick={() => setAddMode((prev) => !prev)}
        />
      </div>

      {sortedUsers.length === 0 ? (
        <div style={{ padding: "20px", textAlign: "center", color: "#888" }}>
          {input ? "No users found" : "No other users yet"}
        </div>
      ) : (
        sortedUsers.map((user) => {
          const chat = existingChats[user.id];
          const hasUnread = chat && !chat.isSeen && chat.lastMessage;

          return (
            <div
              className="item"
              key={user.id}
              onClick={() => handleSelectUser(user)}
              style={{
                backgroundColor: hasUnread ? "#5183fe" : "transparent",
                cursor: "pointer"
              }}
            >
              <img
                src={
                  user.blocked?.includes(currentUser.id)
                    ? "./avatar.png"
                    : user.avatar || "./avatar.png"
                }
                alt=""
              />
              <div className="texts">
                <span>
                  {user.blocked?.includes(currentUser.id)
                    ? "User"
                    : user.username}
                </span>
                <p style={{
                  fontSize: "12px",
                  color: chat?.lastMessage ? "#ddd" : "#888",
                  fontStyle: chat?.lastMessage ? "normal" : "italic"
                }}>
                  {chat?.lastMessage || "Click to start chatting"}
                </p>
              </div>
              {hasUnread && (
                <div
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "50%",
                    backgroundColor: "#5183fe",
                    marginLeft: "auto",
                    marginRight: "10px"
                  }}
                />
              )}
            </div>
          );
        })
      )}

      {addMode && <AddUser />}
    </div>
  );
};

export default ChatList;