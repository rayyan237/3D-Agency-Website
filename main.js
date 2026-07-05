import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

/* =========================================================================
   MODULE 1: NAVBAR CONTROLLER
   ========================================================================= */
class NavbarController {
  constructor() {
    this.navbar = document.getElementById('main-nav');
    this.hamburger = document.getElementById('hamburger');
    this.mobileMenu = document.getElementById('mobile-menu');
    this.lastScrollY = window.scrollY;

    this.bindEvents();
  }

  bindEvents() {
    // Toggle the mobile menu when the hamburger is clicked
    if (this.hamburger) {
      this.hamburger.addEventListener('click', () => {
        this.hamburger.classList.toggle('active');
        this.mobileMenu.classList.toggle('active');
      });
    }

    // Auto-close the mobile menu if a user clicks a link
    if (this.mobileMenu) {
      const links = this.mobileMenu.querySelectorAll('span');
      links.forEach(link => {
        link.addEventListener('click', () => {
          this.hamburger.classList.remove('active');
          this.mobileMenu.classList.remove('active');
        });
      });
    }
  }

  update(currentScrollY) {
    // Prevent the navbar from hiding if the mobile menu is currently open
    if (this.mobileMenu && this.mobileMenu.classList.contains('active')) return;

    if (currentScrollY > this.lastScrollY && currentScrollY > 50) {
      this.navbar.classList.add('hidden');
    } else if (currentScrollY < this.lastScrollY) {
      this.navbar.classList.remove('hidden');
    }
    this.lastScrollY = currentScrollY;
  }
}

/* =========================================================================
   MODULE 2: TEXT & VIDEO CONTROLLER
   ========================================================================= */
class ContentController {
  constructor() {
    this.cp1 = document.getElementById('cp-1');
    this.cp2 = document.getElementById('cp-2');
    this.cp3 = document.getElementById('cp-3');
    this.vidContainer = document.getElementById('video-container');
    this.videoElement = document.getElementById('agency-video');
    this.videoIsActive = false;
  }
  update(cameraProgress) {
    this.cp1.classList.toggle('active', cameraProgress >= 0.00 && cameraProgress <= 0.15);
    this.cp2.classList.toggle('active', cameraProgress >= 0.35 && cameraProgress <= 0.50);
    this.cp3.classList.toggle('active', cameraProgress >= 0.70 && cameraProgress <= 0.85);

    if (cameraProgress >= 0.98 && !this.videoIsActive) {
      this.videoIsActive = true;
      this.vidContainer.style.visibility = 'visible';
      this.vidContainer.style.opacity = '1';
      this.videoElement.play();
    } else if (cameraProgress < 0.98 && this.videoIsActive) {
      this.videoIsActive = false;
      this.vidContainer.style.opacity = '0';
      this.vidContainer.style.visibility = 'hidden';
      this.videoElement.pause();
    }
  }
}

/* =========================================================================
   MODULE 3: 3D TUNNEL ENGINE 
   ========================================================================= */
class TunnelScene {
  constructor() {
    // High-Contrast Corporate Palette
    this.wallColor = 0x0A192F;     // Deep slate navy (distinct from the floor)
    this.floorColor = 0x000000;    // Pure pitch black (creates a hard grounding boundary)
    this.gridColor = 0x366882;     // Muted structural teal lines
    this.lightColor = 0xA2C8DB;    // Soft, icy atmospheric exit light
    this.particleColor = 0x88B3C9; // Subtle floating dust
    
    this.initScene();
    this.buildTunnel();
    this.addImmersiveParticles();
  }
  
  initScene() {
    const container = document.getElementById('canvas-container');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.lightColor);
    this.scene.fog = new THREE.Fog(this.lightColor, 20, 140); 

    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1000);
    
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
    container.appendChild(this.renderer.domElement);

    // Adjusted HemisphereLight to ensure it doesn't wash out the pitch-black floor
    const hemiLight = new THREE.HemisphereLight(0xA2C8DB, 0x000000, 0.7); 
    this.scene.add(hemiLight);
  }
  
  buildTunnel() {
    this.curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5, 0, 15),      
      new THREE.Vector3(25, 0, -40),     
      new THREE.Vector3(35, 0, -95),     
      new THREE.Vector3(-25, 0, -165),   
      new THREE.Vector3(20, 0, -240)     
    ]);

    const endPos = this.curve.getPointAt(1.0);
    const exitLight = new THREE.PointLight(this.lightColor, 2.5, 200);
    exitLight.position.set(endPos.x, endPos.y, endPos.z);
    this.scene.add(exitLight);

    const R = 8, H = 7, wallSegments = 5, archSegments = 16, profile = [];
    for(let i = 0; i <= wallSegments; i++) profile.push({ x: R, y: -H + (H * i / wallSegments) });
    for(let i = 1; i <= archSegments; i++) profile.push({ x: R * Math.cos((i / archSegments) * Math.PI), y: R * Math.sin((i / archSegments) * Math.PI) });
    for(let i = 1; i <= wallSegments; i++) profile.push({ x: -R, y: 0 - (H * i / wallSegments) });
    
    const ptsCount = profile.length;
    const depthSteps = 280, vertices = []; 

    for(let i = 0; i <= depthSteps; i++) {
      const u = i / depthSteps;
      const pos = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
      const trueUp = new THREE.Vector3().crossVectors(right, tangent).normalize();

      for(let j = 0; j < ptsCount; j++) {
        const vertex = new THREE.Vector3().copy(pos)
          .add(right.clone().multiplyScalar(profile[j].x))
          .add(trueUp.clone().multiplyScalar(profile[j].y));
        vertices.push(vertex.x, vertex.y, vertex.z);
      }
    }

    const lineIndices = [], solidIndices = [];
    const ringSpacing = 6; 

    for(let i = 0; i < depthSteps; i++) {
      for(let j = 0; j < ptsCount - 1; j++) {
        let current = i * ptsCount + j;
        let nextInRing = current + 1;
        let nextInDepth = (i + 1) * ptsCount + j;
        let diagonal = nextInDepth + 1;

        // 1. Longitudinal lines
        lineIndices.push(current, nextInDepth);

        // 2. Rings (creates the bricks)
        if (i % ringSpacing === 0) {
          lineIndices.push(current, nextInRing);
        }

        // 3. Solid walls
        solidIndices.push(current, nextInRing, nextInDepth);
        solidIndices.push(nextInRing, diagonal, nextInDepth);
      }
      
      // --- THE BUG FIX: The Left Boundary Line ---
      // We must explicitly draw a line for the very last coordinate on the left side of the floor.
      let lastPoint = i * ptsCount + (ptsCount - 1);
      let lastPointNext = (i + 1) * ptsCount + (ptsCount - 1);
      lineIndices.push(lastPoint, lastPointNext);
    }

    // --- SOLID WALL MESH ---
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const solidGeo = geometry.clone(); 
    solidGeo.setIndex(solidIndices);
    solidGeo.computeVertexNormals(); 

    const pbrMaterial = new THREE.MeshStandardMaterial({ 
      color: this.wallColor, 
      roughness: 0.90,  
      metalness: 0.10,  
      side: THREE.DoubleSide, 
      polygonOffset: true, 
      polygonOffsetFactor: 1, 
      polygonOffsetUnits: 1 
    });

    const tunnelMesh = new THREE.Mesh(solidGeo, pbrMaterial);
    this.scene.add(tunnelMesh);

    // --- RECTANGULAR FAT LINES ENGINE ---
    const linePositions = [];
    for (let i = 0; i < lineIndices.length; i++) {
      const idx = lineIndices[i] * 3;
      linePositions.push(vertices[idx], vertices[idx + 1], vertices[idx + 2]);
    }
    const lineGeo = new LineSegmentsGeometry();
    lineGeo.setPositions(linePositions);
    this.lineMat = new LineMaterial({ 
      color: this.gridColor, 
      linewidth: 2, 
      transparent: true, 
      opacity: 0.8,
      resolution: new THREE.Vector2(window.innerWidth, window.innerHeight) 
    });
    const thickLines = new LineSegments2(lineGeo, this.lineMat);
    this.scene.add(thickLines);

    // --- ABSOLUTE BLACK FLOOR ---
    const floorGeo = new THREE.PlaneGeometry(800, 800);
    const floorMat = new THREE.MeshStandardMaterial({ 
      color: this.floorColor, 
      roughness: 1.0, 
      metalness: 0.0 
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.y = -H; 
    this.scene.add(floor);
  }

  addImmersiveParticles() {
    const particleCount = 1500;
    const particleGeo = new THREE.BufferGeometry();
    const particlePos = [];
    
    for(let i = 0; i < particleCount; i++) {
      const u = Math.random(); 
      const basePos = this.curve.getPointAt(u);
      const offsetDist = Math.random() * 7; 
      const angle = Math.random() * Math.PI * 2;
      
      particlePos.push(
         basePos.x + Math.cos(angle) * offsetDist,
         basePos.y + (Math.random() * 12 - 6), 
         basePos.z + Math.sin(angle) * offsetDist
      );
    }
    
    particleGeo.setAttribute('position', new THREE.Float32BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({ 
      color: this.particleColor, 
      size: 0.06, 
      transparent: true, 
      opacity: 0.5 
    });
    
    this.particles = new THREE.Points(particleGeo, particleMat);
    this.scene.add(this.particles);
  }
  
  render(cameraProgress) {
    const camPos = this.curve.getPointAt(cameraProgress);
    camPos.y = -3; 
    this.camera.position.copy(camPos);
    
    const targetLook = this.curve.getPointAt(Math.min(cameraProgress + 0.025, 1.0));
    targetLook.y = -3; 
    this.camera.lookAt(targetLook);
    
    this.renderer.render(this.scene, this.camera);
  }
  
  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.lineMat) {
      this.lineMat.resolution.set(window.innerWidth, window.innerHeight);
    }
  }
}

/* =========================================================================
   MODULE 4: MAIN APPLICATION LOGIC (With Deceleration Cushions)
   ========================================================================= */
class App {
  constructor() {
    this.navbar = new NavbarController();
    this.content = new ContentController();
    this.tunnel = new TunnelScene();
    
    this.targetProgress = 0;
    this.currentProgress = 0;

    this.keyframes = [
      { scroll: 0.00, scene: 0.00 },
      { scroll: 0.05, scene: 0.05 }, 
      { scroll: 0.15, scene: 0.08 }, 
      { scroll: 0.25, scene: 0.35 }, 
      { scroll: 0.40, scene: 0.45 }, 
      { scroll: 0.55, scene: 0.48 }, 
      { scroll: 0.70, scene: 0.75 }, 
      { scroll: 0.80, scene: 0.80 }, 
      { scroll: 0.90, scene: 0.83 }, 
      { scroll: 0.98, scene: 0.98 },
      { scroll: 1.00, scene: 1.00 }
    ];

    // Perfect centering anchors
    this.anchors = [
      0.00,   // Top
      0.10,   // Heading 1
      0.475,  // Heading 2
      0.85,   // Heading 3
      1.00    // Video
    ];
    
    this.scrollTimeout = null;
    this.userInteracted = false;
    this.scrollDirection = 1; 

    this.bindEvents();
    this.animate();
  }

  getMappedProgress(rawScroll) {
    for (let i = 0; i < this.keyframes.length - 1; i++) {
      let k1 = this.keyframes[i];
      let k2 = this.keyframes[i + 1];
      if (rawScroll >= k1.scroll && rawScroll <= k2.scroll) {
        let t = (rawScroll - k1.scroll) / (k2.scroll - k1.scroll);
        return k1.scene + t * (k2.scene - k1.scene);
      }
    }
    return rawScroll > 0.5 ? 1 : 0;
  }

  snapToIntent(currentRawProgress, maxScroll) {
    let targetAnchor = null;
    const intentBuffer = 0.02; 

    if (this.scrollDirection === 1) {
      targetAnchor = this.anchors.find(anchor => anchor > currentRawProgress + intentBuffer);
      if (targetAnchor === undefined) targetAnchor = this.anchors[this.anchors.length - 1];
    } else {
      const reversedAnchors = [...this.anchors].reverse();
      targetAnchor = reversedAnchors.find(anchor => anchor < currentRawProgress - intentBuffer);
      if (targetAnchor === undefined) targetAnchor = this.anchors[0];
    }

    if (targetAnchor !== null) {
      const targetY = targetAnchor * maxScroll;
      window.scrollTo({
        top: targetY,
        behavior: 'smooth'
      });
    }
  }

  bindEvents() {
    let prevScrollY = window.scrollY;

    window.addEventListener('wheel', () => { this.userInteracted = true; }, { passive: true });
    window.addEventListener('touchstart', () => { this.userInteracted = true; }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if(['ArrowUp','ArrowDown','Space','PageUp','PageDown'].includes(e.code)) {
        this.userInteracted = true;
      }
    });

    window.addEventListener('scroll', () => {
      const currentScrollY = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const rawProgress = maxScroll > 0 ? currentScrollY / maxScroll : 0;
      
      if (currentScrollY > prevScrollY) {
        this.scrollDirection = 1; 
      } else if (currentScrollY < prevScrollY) {
        this.scrollDirection = -1; 
      }
      prevScrollY = currentScrollY;

      this.targetProgress = this.getMappedProgress(rawProgress);
      this.navbar.update(currentScrollY);

      clearTimeout(this.scrollTimeout);
      
      if (this.userInteracted) {
        this.scrollTimeout = setTimeout(() => {
          this.userInteracted = false; 
          this.snapToIntent(rawProgress, maxScroll);
        }, 350); 
      }
    });

    window.addEventListener('resize', () => this.tunnel.resize());
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    
    let diff = this.targetProgress - this.currentProgress;
    let currentSpeedLimit = 0.004; 

    // --- THE DOUBLE-CHECKED BRAKES ---
    // Notice how these zones are slightly WIDER than the text zones in ContentController.
    // This allows the camera to decelerate smoothly *before* the text is revealed, in both directions.
    if (
      (this.currentProgress >= 0.00 && this.currentProgress <= 0.18) || // Text is 0.00 to 0.15
      (this.currentProgress >= 0.32 && this.currentProgress <= 0.53) || // Text is 0.35 to 0.50
      (this.currentProgress >= 0.67 && this.currentProgress <= 0.88)    // Text is 0.70 to 0.85
    ) {
      currentSpeedLimit = 0.0015; 
    }

    if (Math.abs(diff) > currentSpeedLimit) {
      diff = Math.sign(diff) * currentSpeedLimit;
    } else {
      diff *= 0.04; 
    }

    this.currentProgress += diff;
    const safeProgress = Math.max(0, Math.min(this.currentProgress, 0.99));
    
    this.content.update(safeProgress);
    this.tunnel.render(safeProgress);
    
    if (this.tunnel.particles) {
      this.tunnel.particles.rotation.y -= 0.0005;
    }
  }
}

const application = new App();