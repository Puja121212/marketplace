import app from "./app";

const port = Number(process.env.PORT) || 4000;   // hosting PORT deti hai
app.listen(port, () => console.log(`Server on port ${port}`));