const db = require("../db");

const checkRoomAndUser = (roomId, userId, callback) => {
  db.query("SELECT * FROM rooms WHERE id = ?", [roomId], (err, room) => {
    if (err) return callback(err);

    if (room.length === 0) {
      return callback(null, { status: 404, message: "Room not found" });
    }

    db.query("SELECT * FROM users WHERE id = ?", [userId], (err, user) => {
      if (err) return callback(err);

      if (user.length === 0) {
        return callback(null, { status: 404, message: "User not found" });
      }

      callback(null, null);
    });
  });
};

exports.joinRoom = (req, res) => {
  const { roomId } = req.params;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ message: "userId is required" });
  }

  checkRoomAndUser(roomId, userId, (err, validationError) => {
    if (err) return res.status(500).json({ message: "Database error" });

    if (validationError) {
      return res.status(validationError.status).json({
        message: validationError.message,
      });
    }

    db.query(
      "SELECT * FROM attendance WHERE room_id = ? AND user_id = ? AND leave_time IS NULL",
      [roomId, userId],
      (err, activeSession) => {
        if (err) return res.status(500).json({ message: "Database error" });

        if (activeSession.length > 0) {
          return res.status(400).json({
            message: "User already joined and has not left yet",
          });
        }

        db.query(
          "INSERT INTO attendance (room_id, user_id, join_time) VALUES (?, ?, NOW())",
          [roomId, userId],
          (err, result) => {
            if (err) return res.status(500).json({ message: "Database error" });

            res.status(201).json({
              message: "User joined room successfully",
              attendanceId: result.insertId,
              roomId,
              userId,
            });
          }
        );
      }
    );
  });
};

exports.leaveRoom = (req, res) => {
  const { roomId } = req.params;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ message: "userId is required" });
  }

  checkRoomAndUser(roomId, userId, (err, validationError) => {
    if (err) return res.status(500).json({ message: "Database error" });

    if (validationError) {
      return res.status(validationError.status).json({
        message: validationError.message,
      });
    }

    db.query(
      "SELECT * FROM attendance WHERE room_id = ? AND user_id = ? AND leave_time IS NULL",
      [roomId, userId],
      (err, session) => {
        if (err) return res.status(500).json({ message: "Database error" });

        if (session.length === 0) {
          return res.status(404).json({
            message: "Active session not found",
          });
        }

        const attendanceId = session[0].id;

        db.query(
          `UPDATE attendance
           SET leave_time = NOW(),
               duration_minutes = TIMESTAMPDIFF(MINUTE, join_time, NOW())
           WHERE id = ?`,
          [attendanceId],
          (err) => {
            if (err) return res.status(500).json({ message: "Database error" });

            res.status(200).json({
              message: "User left room successfully",
              roomId,
              userId,
            });
          }
        );
      }
    );
  });
};

exports.getAttendance = (req, res) => {
  const { roomId } = req.params;
  const role = req.headers.role;

  if (role !== "Trainer") {
    return res.status(403).json({
      message: "Access denied. Only Trainer can view attendance",
    });
  }

  db.query("SELECT * FROM rooms WHERE id = ?", [roomId], (err, room) => {
    if (err) return res.status(500).json({ message: "Database error" });

    if (room.length === 0) {
      return res.status(404).json({ message: "Room not found" });
    }

    db.query(
      `SELECT 
          a.id,
          u.id AS userId,
          u.name,
          u.email,
          u.role,
          a.join_time AS joinTime,
          a.leave_time AS leaveTime,
          a.duration_minutes AS totalDurationMinutes
       FROM attendance a
       JOIN users u ON a.user_id = u.id
       WHERE a.room_id = ?
       ORDER BY a.join_time ASC`,
      [roomId],
      (err, result) => {
        if (err) return res.status(500).json({ message: "Database error" });

        res.status(200).json({
          roomId,
          totalUsers: result.length,
          attendance: result,
        });
      }
    );
  });
};