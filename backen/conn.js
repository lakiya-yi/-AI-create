const mysql = require('mysql');

var conn = mysql.createConnection({
  host     : 'localhost',
  user     : 'root',
  password : '',
  database : 'ai_drawing'
});
 
conn.connect(()=>{
	console.log('数据库连接成功！');
});

module.exports = conn;