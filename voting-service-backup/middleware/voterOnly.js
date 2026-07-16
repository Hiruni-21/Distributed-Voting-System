module.exports = function (req, res, next) {
  if (!req.user || req.user.role !== "VOTER") {
    return res.status(403).send("Only voters can vote");
  }
  next();
};
