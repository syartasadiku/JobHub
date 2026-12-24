import React, { useState, useEffect } from 'react';

const ShowEXPs = () => {
  const [explorers, setExplorers] = useState([]);
  const [expeditions, setExpeditions] = useState([]);

  useEffect(() => {
    const fetchExplorers = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/explorers');
        const data = await response.json();
        setExplorers(data);
      } catch (error) {
        console.error('Error fetching explorers:', error);
      }
    };

    const fetchExpeditions = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/expeditions');
        const data = await response.json();
        setExpeditions(data);
      } catch (error) {
        console.error('Error fetching expeditions:', error);
      }
    };

    fetchExplorers();
    fetchExpeditions();
  }, []);

  return (
    <div>
      <h1>Explorers</h1>
      <ul>
        {explorers.map((explorer) => (
          <li key={explorer.id}>
            {explorer.Name} - {explorer.Nationality}
          </li>
        ))}
      </ul>
      <h1>Expeditions</h1>
      <ul>
        {expeditions.map((expedition) => (
          <li key={expedition.id}>
            {expedition.Destination} - Crew Size: {expedition.CrewSize} (Explorer ID: {expedition.ExplorerId})
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ShowEXPs;
