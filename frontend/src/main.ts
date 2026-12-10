import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import { router } from "./router";
import { vMagnetic, vSpotlight } from "./directives/interactive";
import "./style.css";

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.directive("spotlight", vSpotlight);
app.directive("magnetic", vMagnetic);
app.mount("#app");
