const bcrypt = require('bcryptjs');

// 加密密码
function encryptPassword(plainPwd) {
    const salt = bcrypt.genSaltSync(10);
    return bcrypt.hashSync(plainPwd, salt);
}

// 验证密码
function comparePassword(plainPwd, hashedPwd) {
    return bcrypt.compareSync(plainPwd, hashedPwd);
}

module.exports = {
    encryptPassword,
    comparePassword
};