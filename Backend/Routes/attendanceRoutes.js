const express = require("express");
const router = express.Router();

const {
  joinRoom,
  leaveRoom,
  getAttendance,
} = require("../controllers/attendanceController");

router.post("/rooms/:roomId/join", joinRoom);
router.post("/rooms/:roomId/leave", leaveRoom);
router.get("/rooms/:roomId/attendance", getAttendance);

module.exports = router;